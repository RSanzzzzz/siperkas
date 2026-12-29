
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react'

import { supabase } from '../services/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [session, setSession] = useState(null)
    const [profile, setProfile] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let mounted = true

        async function loadProfile(currentSession) {
            if (!currentSession) {
                setProfile(null)
                return
            }

            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', currentSession.user.id)
                .single()

            if (!mounted) return

            if (error) {
                console.error('Gagal mengambil profil:', error.message)
                setProfile(null)
                return
            }

            setProfile(data)
        }

        async function initialize() {
            const { data, error } = await supabase.auth.getSession()

            if (!mounted) return

            if (error) {
                console.error('Gagal mengambil sesi:', error.message)
            }

            setSession(data?.session ?? null)
            await loadProfile(data?.session ?? null)

            if (mounted) setLoading(false)
        }

        initialize()

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                if (!mounted) return

                setSession(newSession)

                if (!newSession) {
                    setProfile(null)
                    setLoading(false)
                }
            }
        )

        return () => {
            mounted = false
            subscription.unsubscribe()
        }
    }, [])

    useEffect(() => {
        if (!session) return

        let active = true

        async function refreshProfile() {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', session.user.id)
                .single()

            if (!active) return

            if (error) {
                console.error('Gagal mengambil profil:', error.message)
                setProfile(null)
                return
            }

            setProfile(data)
        }

        refreshProfile()

        return () => {
            active = false
        }
    }, [session])

    async function login(email, password) {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        })

        if (error) return { error }

        const { data: userProfile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single()

        if (profileError || !userProfile || !userProfile.is_active) {
            await supabase.auth.signOut()

            return {
                error: profileError || new Error(
                    'Akun tidak aktif atau profil tidak ditemukan.'
                ),
            }
        }

        setSession(data.session)
        setProfile(userProfile)

        return { error: null }
    }

    async function updateProfileAvatar(file) {
        if (!session?.user || !profile) {
            return {
                error: new Error('Sesi pengguna tidak ditemukan.'),
            }
        }

        if (!file || !file.type.startsWith('image/')) {
            return {
                error: new Error('File harus berupa gambar.'),
            }
        }

        if (file.size > 5 * 1024 * 1024) {
            return {
                error: new Error('Ukuran foto maksimal 5 MB.'),
            }
        }

        const allowedTypes = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
        }

        const extension = allowedTypes[file.type]

        if (!extension) {
            return {
                error: new Error('Format foto harus JPG, PNG, atau WEBP.'),
            }
        }

        const userId = session.user.id
        const oldAvatarUrl = profile.avatar_url

        const filePath = `${userId}/avatar-${Date.now()}.${extension}`

        // Upload foto baru.
        const { error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(filePath, file, {
                contentType: file.type,
                cacheControl: '3600',
                upsert: false,
            })

        if (uploadError) {
            return { error: uploadError }
        }

        // Ambil URL publik foto.
        const { data: publicUrlData } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath)

        const avatarUrl = publicUrlData.publicUrl

        // Simpan URL menggunakan fungsi database yang sudah dibuat.
        const { error: updateError } = await supabase.rpc(
            'set_my_avatar_url',
            {
                p_avatar_url: avatarUrl,
            }
        )

        if (updateError) {
            // Hapus foto baru jika penyimpanan URL gagal.
            await supabase.storage
                .from('avatars')
                .remove([filePath])

            return { error: updateError }
        }

        // Perbarui profil di aplikasi tanpa login ulang.
        setProfile((current) => ({
            ...current,
            avatar_url: avatarUrl,
        }))

        // Hapus foto lama setelah foto baru berhasil tersimpan.
        if (oldAvatarUrl) {
            const marker = '/storage/v1/object/public/avatars/'
            const oldPathIndex = oldAvatarUrl.indexOf(marker)

            if (oldPathIndex !== -1) {
                const oldPath = decodeURIComponent(
                    oldAvatarUrl.substring(oldPathIndex + marker.length)
                        .split('?')[0]
                )

                if (oldPath.startsWith(`${userId}/`)) {
                    const { error: deleteError } = await supabase.storage
                        .from('avatars')
                        .remove([oldPath])

                    if (deleteError) {
                        console.error(
                            'Foto lama gagal dihapus:',
                            deleteError.message
                        )
                    }
                }
            }
        }

        return {
            error: null,
            avatarUrl,
        }
    }

    async function logout() {
        return await supabase.auth.signOut()
    }

    return (
        <AuthContext.Provider
            value={{
                session,
                user: session?.user ?? null,
                profile,
                loading,
                login,
                logout,
                updateProfileAvatar,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('useAuth harus digunakan di dalam AuthProvider')
    }

    return context
}
