
import {
  LayoutDashboard,
  ClipboardList,
  FileSpreadsheet,
  BarChart3,
  Archive,
  Users,
  RefreshCw,
  HeartPulse,
  LogOut,
} from 'lucide-react'

import LogoSiperkas from '../assets/Logo-Siperkas.jpeg'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/NotificationProvider'

const menuItems = [
  {
    title: 'MENU UTAMA',
    items: [
      { label: 'Beranda', icon: LayoutDashboard, path: '/' },
    ],
  },
  {
    title: 'REKAP KESEHATAN',
    items: [
      { label: 'Rekap PKGS', icon: ClipboardList, path: '/pkgs' },
      { label: 'Rekap CKG', icon: HeartPulse, path: '/ckg' },
      { label: 'Data Rekap', icon: FileSpreadsheet, path: '/data-rekap' },
    ],
  },
  {
    title: 'LAPORAN',
    items: [
      { label: 'Laporan', icon: BarChart3, path: '/laporan' },
      { label: 'Arsip Tahunan', icon: Archive, path: '/arsip' },
    ],
  },
  {
    title: 'PENGELOLAAN',
    items: [
      { label: 'Petugas', icon: Users, path: '/petugas' },
      { label: 'Sinkronisasi', icon: RefreshCw, path: '/sinkronisasi' },
    ],
  },
]

export default function Sidebar({ activePath = '/', onNavigate }) {
  const { profile, logout } = useAuth()
  const { notify, confirm } = useNotification()

  const userName = profile?.full_name || 'Pengguna'
  const initial = userName.charAt(0).toUpperCase()

  async function handleLogout() {
    const confirmed = await confirm({
      title: 'Keluar dari SIPERKAS?',
      message: 'Apakah Anda yakin ingin mengakhiri sesi saat ini?',
      confirmText: 'Ya, Keluar',
      cancelText: 'Batal',
      variant: 'danger',
    })

    if (!confirmed) return

    const { error } = await logout()

    if (error) {
      notify('Gagal keluar: ' + error.message, 'error')
      return
    }

    notify('Berhasil keluar dari SIPERKAS.', 'success')
    onNavigate?.('/login')
  }

  return (
    <aside className="flex h-full w-64 flex-col border-r border-slate-200 bg-white">

      {/* Header Logo */}
      <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center">
          <img
            src={LogoSiperkas}
            alt="Logo SIPERKAS"
            className="h-full w-full object-contain"
          />
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-wide text-[#1E3A5F]">
            SIPERKAS
          </h1>
          <p className="text-[10px] font-medium tracking-wider text-slate-500">
            SISTEM INFORMASI KESEHATAN
          </p>
        </div>
      </div>

      {/* Menu Navigasi */}
      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
        {menuItems.map((group) => {
          // Menu Pengelolaan hanya untuk Admin.
          if (group.title === 'PENGELOLAAN' && profile?.role !== 'admin') {
            return null
          }

          return (
            <div key={group.title}>
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.5px] text-slate-400">
                {group.title}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = activePath === item.path

                  return (
                    <button
                      key={item.path}
                      onClick={() => onNavigate?.(item.path)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${
                        active
                          ? 'bg-[#E8F1FA] text-[#1E3A5F]'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-[#1E3A5F]'
                      }`}
                    >
                      <Icon size={19} />
                      <span>{item.label}</span>

                      {active && (
                        <span className="ml-auto h-2 w-2 rounded-full bg-[#1E3A5F]" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Informasi Pengguna */}
      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-3 rounded-xl p-3">

          {/* Foto Profil */}
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E8F1FA] text-sm font-bold text-[#1E3A5F]">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Foto profil"
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800">
              {userName}
            </p>
            <p className="text-xs capitalize text-slate-500">
              {profile?.role || 'Petugas'}
            </p>
          </div>
        </div>

        {/* Tombol Logout */}
        <button
          onClick={handleLogout}
          className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
        >
          <LogOut size={19} />
          <span>Keluar</span>
        </button>
      </div>

    </aside>
  )
}
