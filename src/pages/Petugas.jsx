import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../services/supabase'
import { useNotification } from '../components/NotificationProvider'
import {
    Users,
    RefreshCw,
    ShieldCheck,
    UserRound,
    UserCheck,
    UserX,
    UserPlus,
    X,
} from 'lucide-react'

export default function Petugas() {
    const { notify, confirm } = useNotification()

    const [user, setUser] = useState(null)
    const [profile, setProfile] = useState(null)
    const [petugas, setPetugas] = useState([])
    const [loading, setLoading] = useState(true)
    const [savingId, setSavingId] = useState(null)
    const [showCreateForm, setShowCreateForm] = useState(false)
    const [creating, setCreating] = useState(false)

    const [newUser, setNewUser] = useState({
        full_name: '',
        email: '',
        password: '',
        role: 'petugas',
    })

    const isAdmin = profile?.role === 'admin' && profile?.is_active === true

    const fetchPetugas = useCallback(async () => {
        setLoading(true)

        const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, role, is_active, created_at')
            .order('created_at', { ascending: false })

        if (error) {
            console.error('GAGAL MEMUAT PETUGAS:', error)
            notify('Gagal mengambil daftar petugas.', 'error')
            setPetugas([])
        } else {
            setPetugas(data || [])
        }

        setLoading(false)
    }, [notify])

    // Memeriksa pengguna dan profil langsung dari Supabase.
    useEffect(() => {
        let active = true

        async function checkUser() {
            try {
                const {
                    data: { user: currentUser },
                    error: authError,
                } = await supabase.auth.getUser()

                if (authError || !currentUser) {
                    if (active) {
                        setUser(null)
                        setProfile(null)
                        setLoading(false)
                    }
                    return
                }

                const { data: currentProfile, error } = await supabase
                    .from('profiles')
                    .select('id, role, is_active')
                    .eq('id', currentUser.id)
                    .single()

                if (error || !currentProfile) {
                    if (active) {
                        setUser(currentUser)
                        setProfile(null)
                        setLoading(false)
                    }
                    return
                }

                if (!active) return

                setUser(currentUser)
                setProfile(currentProfile)

                if (
                    currentProfile.role === 'admin' &&
                    currentProfile.is_active === true
                ) {
                    await fetchPetugas()
                } else {
                    setLoading(false)
                }
            } catch (error) {
                console.error('GAGAL MEMERIKSA AKUN:', error)

                if (active) {
                    setLoading(false)
                }
            }
        }

        checkUser()

        return () => {
            active = false
        }
    }, [fetchPetugas])

    async function updateProfile(item, changes, confirmation) {
        if (item.id === user?.id) {
            notify('Anda tidak dapat mengubah peran atau status akun sendiri.', 'warning')
            return
        }

        if (confirmation) {
            const approved = await confirm({
                title: confirmation.title,
                message: confirmation.message,
                confirmText: confirmation.confirmText || 'Ya, Lanjutkan',
                cancelText: 'Batal',
                variant: confirmation.variant || 'warning',
            })

            if (!approved) return
        }

        setSavingId(item.id)

        try {
            const { data, error } = await supabase
                .from('profiles')
                .update(changes)
                .eq('id', item.id)
                .select('id, full_name, role, is_active, created_at')
                .single()

            if (error) {
                console.error('GAGAL MEMPERBARUI PETUGAS:', error)
                notify('Perubahan akun gagal disimpan.', 'error')
                return
            }

            setPetugas((previous) =>
                previous.map((person) =>
                    person.id === data.id ? data : person
                )
            )

            notify('Data akun berhasil diperbarui.', 'success')
        } catch (error) {
            console.error('KESALAHAN UPDATE PETUGAS:', error)
            notify('Tidak dapat terhubung ke server.', 'error')
        } finally {
            setSavingId(null)
        }
    }

    async function handleRoleChange(item, role) {
        if (item.role === role) return

        await updateProfile(
            item,
            { role },
            {
                title: 'Ubah Peran Akun?',
                message: `Ubah peran ${item.full_name || 'petugas'} menjadi ${role === 'admin' ? 'Admin' : 'Petugas'}?`,
                confirmText: 'Ya, Ubah',
            }
        )
    }

    async function handleStatusChange(item) {
        const nextStatus = !item.is_active

        await updateProfile(
            item,
            { is_active: nextStatus },
            {
                title: nextStatus ? 'Aktifkan Akun?' : 'Nonaktifkan Akun?',
                message: nextStatus
                    ? `Aktifkan kembali akun ${item.full_name || 'petugas'}?`
                    : `Nonaktifkan akun ${item.full_name || 'petugas'}? Pengguna tidak dapat mengakses aplikasi selama akun nonaktif.`,
                confirmText: nextStatus ? 'Aktifkan' : 'Nonaktifkan',
                variant: nextStatus ? 'warning' : 'danger',
            }
        )
    }

    async function handleCreateUser(e) {
        e.preventDefault()
    
        if (!newUser.full_name.trim() || !newUser.email.trim() || !newUser.password) {
            notify('Semua kolom wajib diisi.', 'warning')
            return
        }
    
        if (newUser.password.length < 8) {
            notify('Password minimal 8 karakter.', 'warning')
            return
        }
    
        setCreating(true)
    
        try {
            const { data, error } = await supabase.functions.invoke(
                'create-user',
                {
                    body: {
                        full_name: newUser.full_name.trim(),
                        email: newUser.email.trim(),
                        password: newUser.password,
                        role: newUser.role,
                    },
                }
            )
            
            if (error) {
                let pesan = error.message
                try {
                    const isi = await error.context.json()
                    pesan = isi.error || pesan
                } catch {
                    // respons bukan JSON
                }
                console.error('GAGAL MEMBUAT AKUN:', pesan)
                notify(pesan, 'error')
                return
            }
    
            if (!data?.success) {
                notify(data?.error || 'Gagal membuat akun.', 'error')
                return
            }
    
            notify('Akun petugas berhasil dibuat.', 'success')
    
            setNewUser({
                full_name: '',
                email: '',
                password: '',
                role: 'petugas',
            })
    
            setShowCreateForm(false)
            await fetchPetugas()
        } catch (error) {
            console.error('KESALAHAN MEMBUAT AKUN:', error)
            notify('Tidak dapat terhubung ke server.', 'error')
        } finally {
            setCreating(false)
        }
    }

    if (loading && !profile) {
        return (
            <div className="flex min-h-[300px] items-center justify-center text-sm text-slate-500">
                Memeriksa akun pengguna...
            </div>
        )
    }

    if (!isAdmin) {
        return (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
                <ShieldCheck className="mx-auto mb-3 text-red-600" size={32} />
                <h2 className="font-semibold text-red-700">
                    Akses Ditolak
                </h2>
                <p className="mt-1 text-sm text-red-600">
                    Halaman ini hanya dapat diakses oleh Admin aktif.
                </p>
            </div>
        )
    }

    const totalAdmin = petugas.filter((item) => item.role === 'admin').length
    const totalAktif = petugas.filter((item) => item.is_active).length

    return (
        <div className="space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-[#1E3A5F]">
                        Manajemen Petugas
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Kelola peran dan status akun pengguna SIPERKAS.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => setShowCreateForm(true)}
                        className="flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#294d78]"
                    >
                        <UserPlus size={16} />
                        Tambah Petugas
                    </button>

                    <button
                        onClick={fetchPetugas}
                        disabled={loading}
                        className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        Muat Ulang
                    </button>
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <Users className="mb-3 text-blue-600" size={23} />
                    <p className="text-sm text-slate-500">Total Akun</p>
                    <p className="mt-1 text-2xl font-bold text-slate-800">
                        {petugas.length.toLocaleString('id-ID')}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <ShieldCheck className="mb-3 text-amber-600" size={23} />
                    <p className="text-sm text-slate-500">Admin</p>
                    <p className="mt-1 text-2xl font-bold text-slate-800">
                        {totalAdmin.toLocaleString('id-ID')}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <UserCheck className="mb-3 text-green-600" size={23} />
                    <p className="text-sm text-slate-500">Akun Aktif</p>
                    <p className="mt-1 text-2xl font-bold text-slate-800">
                        {totalAktif.toLocaleString('id-ID')}
                    </p>
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 p-5">
                    <h2 className="font-semibold text-slate-800">
                        Daftar Akun Pengguna
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                        Perubahan peran dan status akun akan langsung disimpan.
                    </p>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Memuat daftar petugas...
                    </div>
                ) : petugas.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Belum ada data pengguna.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-5 py-3">Nama</th>
                                    <th className="px-5 py-3">ID Pengguna</th>
                                    <th className="px-5 py-3">Peran</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Terdaftar</th>
                                    <th className="px-5 py-3">Aksi</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {petugas.map((item) => {
                                    const isSelf = item.id === user?.id

                                    return (
                                        <tr key={item.id}>
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-full bg-slate-100 p-2 text-slate-500">
                                                        <UserRound size={18} />
                                                    </div>
                                                    <p className="font-medium text-slate-800">
                                                        {item.full_name || 'Tanpa nama'}
                                                        {isSelf && (
                                                            <span className="ml-2 text-xs text-blue-600">
                                                                (Anda)
                                                            </span>
                                                        )}
                                                    </p>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4 font-mono text-xs text-slate-500">
                                                {item.id.slice(0, 8)}...
                                            </td>

                                            <td className="px-5 py-4">
                                                <select
                                                    value={item.role}
                                                    disabled={isSelf || savingId === item.id}
                                                    onChange={(e) => handleRoleChange(item, e.target.value)}
                                                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                                                >
                                                    <option value="petugas">Petugas</option>
                                                    <option value="admin">Admin</option>
                                                </select>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                                                    item.is_active
                                                        ? 'bg-green-100 text-green-700'
                                                        : 'bg-red-100 text-red-700'
                                                }`}>
                                                    {item.is_active ? 'Aktif' : 'Nonaktif'}
                                                </span>
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                                                {item.created_at
                                                    ? new Date(item.created_at).toLocaleDateString('id-ID')
                                                    : '-'}
                                            </td>

                                            <td className="px-5 py-4">
                                                <button
                                                    onClick={() => handleStatusChange(item)}
                                                    disabled={isSelf || savingId === item.id}
                                                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                                                        item.is_active
                                                            ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                                            : 'bg-green-50 text-green-700 hover:bg-green-100'
                                                    }`}
                                                >
                                                    {item.is_active
                                                        ? <UserX size={15} />
                                                        : <UserCheck size={15} />}
                                                    {savingId === item.id
                                                        ? 'Menyimpan...'
                                                        : item.is_active
                                                            ? 'Nonaktifkan'
                                                            : 'Aktifkan'}
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                <p className="font-semibold">Informasi pengelolaan akun</p>
                <p className="mt-1">
                    Pembuatan akun baru dilakukan melalui Supabase Authentication.
                    Setelah akun dibuat, profil pengguna akan muncul di daftar ini.
                    Pengaturan peran dan status dilakukan dari halaman ini.
                </p>
            </div>

            {showCreateForm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h2 className="text-lg font-bold text-[#1E3A5F]">
                                    Tambah Akun Petugas
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Buat akun pengguna SIPERKAS baru.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowCreateForm(false)}
                                disabled={creating}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateUser} className="space-y-4 p-5">
                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Nama Lengkap
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newUser.full_name}
                                    onChange={(e) =>
                                        setNewUser({ ...newUser, full_name: e.target.value })
                                    }
                                    placeholder="Masukkan nama lengkap"
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={newUser.email}
                                    onChange={(e) =>
                                        setNewUser({ ...newUser, email: e.target.value })
                                    }
                                    placeholder="nama@email.com"
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={newUser.password}
                                    onChange={(e) =>
                                        setNewUser({ ...newUser, password: e.target.value })
                                    }
                                    placeholder="Minimal 8 karakter"
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
                                />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                                    Peran Akun
                                </label>
                                <select
                                    value={newUser.role}
                                    onChange={(e) =>
                                        setNewUser({ ...newUser, role: e.target.value })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
                                >
                                    <option value="petugas">Petugas</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>

                            <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">
                                Akun baru akan langsung berstatus aktif dan dapat digunakan untuk login.
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateForm(false)}
                                    disabled={creating}
                                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                                >
                                    Batal
                                </button>

                                <button
                                    type="submit"
                                    disabled={creating}
                                    className="flex items-center gap-2 rounded-xl bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#294d78] disabled:opacity-50"
                                >
                                    {creating ? 'Membuat Akun...' : 'Buat Akun'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
