import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'

import {
  ClipboardList,
  HeartPulse,
  MapPin,
  Users,
  Plus,
  ArrowRight,
  CalendarDays,
  Activity,
  UserRound,
  RefreshCw,
} from 'lucide-react'

import StatCard from '../components/StatCard'
import SyncStatus from '../components/SyncStatus'

export default function Dashboard() {
  const { profile } = useAuth()

  const [recaps, setRecaps] = useState([])
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState('')

  // Bagian khusus Admin.
  const isAdmin = profile?.role === 'admin'

  const today = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const loadDashboard = async () => {
    setLoading(true)
    setDbError('')

    try {
      const [recapResult, profileResult] = await Promise.all([
        supabase
          .from('recaps')
          .select(`
            id,
            module,
            recap_date,
            school_name,
            activity_location,
            village,
            participants_examined,
            created_by,
            created_at
          `)
          .order('created_at', { ascending: false }),

        supabase
          .from('profiles')
          .select('id, full_name, role, is_active'),
      ])

      if (recapResult.error) throw recapResult.error

      setRecaps(recapResult.data || [])

      if (!profileResult.error) {
        setProfiles(profileResult.data || [])
      }
    } catch (error) {
      console.error('Gagal memuat dashboard:', error)
      setDbError(error.message || 'Gagal mengambil data dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const pkgs = recaps.filter(
    item => item.module?.toUpperCase() === 'PKGS'
  )

  const ckg = recaps.filter(
    item => item.module?.toUpperCase() === 'CKG'
  )

  const locations = new Set(
    recaps
      .map(item =>
        item.activity_location?.trim() ||
        item.school_name?.trim()
      )
      .filter(Boolean)
      .map(location => location.toLowerCase())
  )

  const totalParticipants = recaps.reduce(
    (total, item) =>
      total + (Number(item.participants_examined) || 0),
    0
  )

  const activePetugas = profiles.filter(
    item => item.is_active === true
  ).length

  const getLocation = item =>
    item.activity_location || item.school_name || item.village || '-'

  const getPetugas = id => {
    const profile = profiles.find(item => item.id === id)
    return profile?.full_name || 'Petugas'
  }

  const formatDate = date => {
    if (!date) return '-'

    return new Date(date).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="space-y-7">

      {/* Sambutan */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Selamat Datang di SIPERKAS
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Sistem Informasi Perekapan Kesehatan
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <CalendarDays size={18} className="text-[#1E3A5F]" />
          {today}
        </div>
      </section>

      {/* Ringkasan */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800">
              Ringkasan Data
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Seluruh data rekap dari semua petugas
            </p>
          </div>

          <button
            onClick={loadDashboard}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {dbError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {dbError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Rekap PKGS"
            value={loading ? '...' : pkgs.length}
            description="Jumlah kegiatan PKGS"
            icon={ClipboardList}
            color="navy"
          />

          <StatCard
            title="Total Rekap CKG"
            value={loading ? '...' : ckg.length}
            description="Jumlah kegiatan CKG"
            icon={HeartPulse}
            color="green"
          />

          <StatCard
            title="Lokasi Kegiatan"
            value={loading ? '...' : locations.size}
            description="Jumlah lokasi unik tercatat"
            icon={MapPin}
            color="teal"
          />

          <StatCard
            title="Total Petugas"
            value={loading ? '...' : profiles.length || 0}
            description="Seluruh akun terdaftar"
            icon={Users}
            color="red"
          />
        </div>
      </section>

      {/* Statistik tambahan */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A5F]">
              <Activity size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">
                Total Kegiatan Tercatat
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {loading ? '...' : recaps.length.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-600">
              <Users size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">
                Total Peserta Diperiksa
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {loading ? '...' : totalParticipants.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Akses Cepat */}
      <section>
        <h3 className="mb-4 font-bold text-slate-800">Akses Cepat</h3>

        <div className="grid gap-4 md:grid-cols-2">
          <Link
            to="/pkgs"
            className="group flex items-center justify-between rounded-2xl bg-[#1E3A5F] p-5 text-left text-white shadow-sm transition hover:bg-[#294D78]"
          >
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <ClipboardList size={23} />
              </div>
              <h4 className="font-bold">Input Rekap PKGS</h4>
              <p className="mt-1 text-xs text-blue-100">
                Masukkan data pemeriksaan kesehatan sekolah
              </p>
            </div>
            <Plus size={25} className="transition group-hover:rotate-90" />
          </Link>

          <Link
            to="/ckg"
            className="group flex items-center justify-between rounded-2xl bg-[#0F766E] p-5 text-left text-white shadow-sm transition hover:bg-[#115E59]"
          >
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <HeartPulse size={23} />
              </div>
              <h4 className="font-bold">Input Rekap CKG</h4>
              <p className="mt-1 text-xs text-teal-100">
                Masukkan data kegiatan Cek Kesehatan Gratis
              </p>
            </div>
            <Plus size={25} className="transition group-hover:rotate-90" />
          </Link>
        </div>
      </section>

      {/* Aktivitas Terbaru dan Status Sistem - Khusus Admin */}
      {isAdmin && (
        <section className="grid gap-5 xl:grid-cols-3">

          {/* Aktivitas Terbaru */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800">
                  Aktivitas Terbaru
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Lima data terakhir dari seluruh petugas
                </p>
              </div>

              <Link
                to="/data-rekap"
                className="flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline"
              >
                Lihat Semua <ArrowRight size={14} />
              </Link>
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Memuat aktivitas...
              </div>
            ) : recaps.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <ClipboardList size={32} className="mb-3 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">
                  Belum Ada Aktivitas
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Data rekap akan muncul setelah tersimpan.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recaps.slice(0, 5).map(item => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        item.module?.toUpperCase() === 'PKGS'
                          ? 'bg-blue-50 text-[#1E3A5F]'
                          : 'bg-green-50 text-green-600'
                      }`}>
                        {item.module?.toUpperCase() === 'PKGS'
                          ? <ClipboardList size={20} />
                          : <HeartPulse size={20} />}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {getLocation(item)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.module} · {formatDate(item.recap_date)}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                          <UserRound size={12} />
                          {getPetugas(item.created_by)}
                        </p>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      item.module?.toUpperCase() === 'PKGS'
                        ? 'bg-blue-50 text-[#1E3A5F]'
                        : 'bg-green-50 text-green-700'
                    }`}>
                      {item.module}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Status Sistem */}
          <div className="space-y-4">
            <div>
              <h3 className="mb-3 font-bold text-slate-800">
                Status Sistem
              </h3>
              <SyncStatus status="pending" />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-slate-700">
                Database Utama
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${
                  dbError ? 'bg-red-500' : loading ? 'bg-amber-400' : 'bg-green-500'
                }`} />
                <span className="text-sm text-slate-500">
                  {dbError
                    ? 'Terjadi gangguan'
                    : loading
                      ? 'Menghubungkan...'
                      : 'Terhubung'}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Database Supabase sebagai penyimpanan utama SIPERKAS.
              </p>
            </div>
          </div>

        </section>
      )}

    </div>
  )
}
