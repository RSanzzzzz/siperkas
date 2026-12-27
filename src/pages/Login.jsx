
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import LogoSiperkas from '../assets/Logo-Siperkas.jpeg'

export default function Login() {
    const navigate = useNavigate()
    const { login } = useAuth()

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [emailError, setEmailError] = useState(false)
    const [passwordError, setPasswordError] = useState(false)



    async function handleLogin(e) {
        e.preventDefault()
        setError('')
        setEmailError(false)
        setPasswordError(false)

        if (!email.trim() && !password) {
            setError('Email dan password wajib diisi.')
            setEmailError(true)
            setPasswordError(true)
            return
        }

        if (!email.trim()) {
            setError('Email wajib diisi.')
            setEmailError(true)
            return
        }

        if (!password) {
            setError('Password wajib diisi.')
            setPasswordError(true)
            return
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

        if (!emailPattern.test(email.trim())) {
            setError('Format email tidak valid.')
            setEmailError(true)
            return
        }

        setLoading(true)

        try {
            const { error } = await login(email.trim(), password)

            if (error) {
                console.error('LOGIN ERROR:', error)

                const message = error.message?.toLowerCase() || ''

                if (message.includes('invalid login credentials')) {
                    setError('Email atau password yang Anda masukkan salah.')
                } else if (
                    message.includes('akun tidak aktif') ||
                    message.includes('profil tidak ditemukan')
                ) {
                    setError('Akun Anda tidak aktif. Silakan hubungi administrator.')
                } else if (
                    message.includes('fetch') ||
                    message.includes('network')
                ) {
                    setError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
                } else {
                    setError('Terjadi kesalahan. Silakan coba beberapa saat lagi.')
                }

                setLoading(false)
                return
            }

            navigate('/', { replace: true })
        } catch (error) {
            console.error('LOGIN ERROR:', error)
            setError('Terjadi kesalahan. Silakan coba beberapa saat lagi.')
            setLoading(false)
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

                <div className="mb-8 text-center">
                    <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center">
                        <img
                            src={LogoSiperkas}
                            alt="Logo SIPERKAS"
                            className="h-full w-full object-contain"
                        />
                    </div>

                    <h1 className="text-2xl font-bold text-[#1E3A5F]">
                        SIPERKAS
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Sistem Informasi Perekapan Kesehatan
                    </p>
                </div>

                <div className="mb-6">
                    <h2 className="text-xl font-semibold text-slate-800">
                        Selamat Datang
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Silakan masuk menggunakan akun petugas Anda.
                    </p>
                </div>

                <form onSubmit={handleLogin} noValidate className="space-y-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Email
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value)
                                setError('')
                                setEmailError(false)
                            }}
                            placeholder="Masukkan email"
                            autoComplete="username"
                            className={`w-full rounded-lg border px-4 py-3 outline-none transition focus:ring-2 ${emailError
                                    ? 'border-red-500 bg-red-50 focus:border-red-500 focus:ring-red-500/10'
                                    : 'border-slate-300 focus:border-[#1E3A5F] focus:ring-[#1E3A5F]/10'
                                }`}
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Password
                        </label>

                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value)
                                    setError('')
                                    setPasswordError(false)
                                }}
                                placeholder="Masukkan password"
                                autoComplete="current-password"
                                className={`w-full rounded-lg border px-4 py-3 pr-12 outline-none transition focus:ring-2 ${passwordError
                                        ? 'border-red-500 bg-red-50 focus:border-red-500 focus:ring-red-500/10'
                                        : 'border-slate-300 focus:border-[#1E3A5F] focus:ring-[#1E3A5F]/10'
                                    }`}
                            />

                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                            >
                                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                        >
                            <AlertCircle
                                size={20}
                                className="mt-0.5 shrink-0 text-red-500"
                            />

                            <p className="leading-relaxed">
                                {error}
                            </p>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-3 font-semibold text-white transition hover:bg-[#294D78] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <LogIn size={18} />
                        {loading ? 'Memproses...' : 'Masuk'}
                    </button>
                </form>

                <p className="mt-8 text-center text-xs text-slate-400">
                    SIPERKAS © 2027
                </p>
            </div>
        </div>
    )
}
