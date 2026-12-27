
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
                error: profileError || new Error('Akun tidak aktif atau profil tidak ditemukan.'),
            }
        }

        setSession(data.session)
        setProfile(userProfile)

        return { error: null }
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
