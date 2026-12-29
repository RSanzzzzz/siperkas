import { useEffect, useState } from 'react'
import {
  CloudUpload,
  RefreshCw,
  Database,
  ShieldCheck,
  AlertCircle,
  Clock,
} from 'lucide-react'

import { supabase } from '../services/supabase'
import { useNotification } from '../components/NotificationProvider'

function Sinkronisasi() {
  const { notify } = useNotification()

  const [checking, setChecking] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [totalData, setTotalData] = useState(null)
  const [lastSync, setLastSync] = useState(() => {
    return localStorage.getItem('siperkas_last_sync')
  })

  useEffect(() => {
    checkAccess()
  }, [])

  // Memeriksa akun dan hak akses Admin.
  const checkAccess = async () => {
    setChecking(true)

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        setAccessError('Sesi login tidak ditemukan.')
        setIsAdmin(false)
        return
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', user.id)
        .single()

      if (error || !profile) {
        setAccessError('Data profil pengguna tidak ditemukan.')
        setIsAdmin(false)
        return
      }

      if (profile.role !== 'admin' || profile.is_active !== true) {
        setAccessError('Fitur ini hanya dapat digunakan oleh Admin aktif.')
        setIsAdmin(false)
        return
      }

      setIsAdmin(true)
      setAccessError('')
    } catch (error) {
      setAccessError('Gagal memeriksa hak akses.')
      setIsAdmin(false)
    } finally {
      setChecking(false)
    }
  }

  // Mengirim seluruh data ke Google Sheets.
  const handleSync = async () => {
    if (syncing) return
  
    setSyncing(true)
  
    try {
      // Panggil Edge Function.
      // Supabase otomatis menyertakan sesi login pengguna.
      const { data, error } = await supabase.functions.invoke(
        'sync-google-sheets',
        {
          body: { source: 'manual' },
        }
      )
  
      if (error) {
        let detail = error.message
      
        if (error.context instanceof Response) {
          try {
            const responseBody = await error.context.clone().json()
      
            detail = JSON.stringify(responseBody)
          } catch {
            detail = error.message
          }
        }
      
        throw new Error(detail)
      }
  
      if (!data?.success) {
        throw new Error(
          data?.message || 'Sinkronisasi gagal.'
        )
      }
  
      setTotalData(data.total)
      setLastSync(data.synced_at)
      
      localStorage.setItem('siperkas_last_sync', data.synced_at)
  
      notify(
        `Sinkronisasi berhasil. ${data.total} data rekap telah dicadangkan.`,
        'success'
      )
    } catch (error) {
      console.error('Sinkronisasi gagal:', error)
  
      notify(
        error.message || 'Sinkronisasi gagal.',
        'error'
      )
    } finally {
      setSyncing(false)
    }
  }

  const formatDate = (date) => {
    if (!date) return '-'

    return new Date(date).toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    })
  }

  if (checking) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <RefreshCw size={20} className="animate-spin" />
          Memeriksa hak akses...
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-1 text-red-600" size={24} />
          <div>
            <h2 className="font-semibold text-red-800">
              Akses Ditolak
            </h2>
            <p className="mt-1 text-sm text-red-700">
              {accessError}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Judul halaman */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Sinkronisasi Google Sheets
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Cadangkan seluruh data rekap SIPERKAS ke Google Sheets.
        </p>
      </div>

      {/* Informasi sinkronisasi */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 text-blue-700" size={24} />

          <div>
            <h2 className="font-semibold text-blue-900">
              Sinkronisasi Khusus Admin
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-blue-800">
              Hanya Admin aktif yang dapat menjalankan pencadangan.
              Data PKGS dan CKG akan disalin dari Supabase ke
              spreadsheet Google Sheets.
            </p>
          </div>
        </div>
      </div>

      {/* Status data */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3">
              <Database className="text-blue-700" size={23} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Data terakhir dicadangkan
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {totalData === null ? '-' : totalData}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-100 p-3">
              <Clock className="text-green-700" size={23} />
            </div>

            <div className="min-w-0">
              <p className="text-sm text-slate-500">
                Waktu sinkronisasi terakhir
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {formatDate(lastSync)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tombol sinkronisasi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 rounded-2xl bg-blue-100 p-5">
            <CloudUpload size={36} className="text-blue-700" />
          </div>

          <h2 className="text-lg font-bold text-slate-800">
            Cadangkan Data Sekarang
          </h2>

          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
            Sistem akan mengambil seluruh data rekap dari Supabase
            dan memperbarui isi spreadsheet Google Sheets dengan
            data terbaru.
          </p>

          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] px-6 py-3 font-semibold text-white transition hover:bg-[#294d78] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={19}
              className={syncing ? 'animate-spin' : ''}
            />
            {syncing ? 'Sedang Menyinkronkan...' : 'Mulai Sinkronisasi'}
          </button>

          {syncing && (
            <p className="mt-3 text-xs text-slate-500">
              Mohon tunggu. Jangan tutup halaman selama proses berlangsung.
            </p>
          )}
        </div>
      </div>

      {/* Informasi hasil */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-2">
          <AlertCircle
            size={20}
            className="mt-0.5 shrink-0 text-amber-700"
          />
          <p className="text-sm leading-relaxed text-amber-800">
            Sinkronisasi ini mengganti isi tab Data Rekap di Google
            Sheets dengan snapshot terbaru dari Supabase. Data lama
            yang tidak lagi ada di Supabase tidak akan dipertahankan
            dalam snapshot tersebut.
          </p>
        </div>
      </div>
    </div>
  )
}

export default Sinkronisasi
