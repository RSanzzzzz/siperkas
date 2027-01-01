import { useEffect, useRef, useState } from 'react'
import {
  Bell,
  CalendarDays,
  Menu,
  Search,
  LogOut,
  X,
  LoaderCircle,
  Camera,
  Check,
  CheckCheck,
  Trash2,
} from 'lucide-react'

import { useNotification } from '../components/NotificationProvider'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../services/supabase'

export default function Header({ title, subtitle, onMenuClick }) {
  const { notify, confirm } = useNotification()
  const navigate = useNavigate()
  const location = useLocation()

  const fileInputRef = useRef(null)
  const profileRef = useRef(null)

  const {
    user,
    profile,
    logout,
    updateProfileAvatar,
  } = useAuth()

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')

  const [notificationOpen, setNotificationOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notificationLoading, setNotificationLoading] = useState(false)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const [deletingNotificationId, setDeletingNotificationId] = useState(null)
  const [deletingAllNotifications, setDeletingAllNotifications] = useState(false)
  const [notificationError, setNotificationError] = useState('')

  const [profileOpen, setProfileOpen] = useState(false)
  const [avatarLoading, setAvatarLoading] = useState(false)
  const [avatarError, setAvatarError] = useState('')

  const isAdmin = profile?.role === 'admin'

  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const unreadCount = notifications.filter(
    (item) => !item.read_at
  ).length

  const roleLabel = profile?.role === 'admin'
    ? 'Administrator'
    : 'Petugas'

  const userName = profile?.full_name || user?.email || 'Pengguna'
  const initial = userName.charAt(0).toUpperCase()

  // Menutup menu profil ketika mengeklik area di luar menu.
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false)
      }
    }

    document.addEventListener('pointerdown', handleClickOutside)

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
    }
  }, [])

  // Menutup menu profil ketika berpindah halaman.
  useEffect(() => {
    setProfileOpen(false)
  }, [location.pathname])

  // Realtime notifikasi Admin.
  useEffect(() => {
    if (!isAdmin || !user?.id) return

    loadNotifications()

    const channel = supabase
      .channel(`admin-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            loadNotifications()
          }

          if (payload.eventType === 'UPDATE') {
            setNotifications((current) =>
              current.map((item) =>
                item.id === payload.new.id
                  ? { ...item, ...payload.new }
                  : item
              )
            )
          }

          if (payload.eventType === 'DELETE') {
            setNotifications((current) =>
              current.filter(
                (item) => item.id !== payload.old.id
              )
            )
          }
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error('Gagal menghubungkan Realtime notifikasi.')
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [isAdmin, user?.id])

  async function loadNotifications() {
    setNotificationLoading(true)

    const { data, error } = await supabase
      .from('notifications')
      .select(`
        id,
        title,
        message,
        actor_name,
        module,
        action,
        recap_id,
        created_at,
        read_at
      `)
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.error('Gagal mengambil notifikasi:', error.message)
    } else {
      setNotifications(data || [])
    }

    setNotificationLoading(false)
  }

  async function handleSearch(event) {
    event.preventDefault()

    const keyword = searchQuery.trim()

    if (!keyword) {
      setSearchResults([])
      setSearchError('')
      return
    }

    setSearchLoading(true)
    setSearchError('')
    setSearchResults([])

    const safeKeyword = keyword.replace(/[%,()]/g, ' ').trim()

    if (!safeKeyword) {
      setSearchLoading(false)
      return
    }

    const conditions = [
      `school_name.ilike.%${safeKeyword}%`,
      `activity_location.ilike.%${safeKeyword}%`,
      `village.ilike.%${safeKeyword}%`,
      `module.ilike.%${safeKeyword}%`,
    ]

    if (/^\d{4}-\d{2}-\d{2}$/.test(safeKeyword)) {
      conditions.push(`recap_date.eq.${safeKeyword}`)
    }

    const { data, error } = await supabase
      .from('recaps')
      .select(`
        id,
        module,
        recap_date,
        school_name,
        activity_location,
        village
      `)
      .or(conditions.join(','))
      .order('recap_date', { ascending: false })
      .limit(10)

    if (error) {
      console.error('Gagal mencari rekap:', error.message)
      setSearchError('Pencarian gagal. Silakan coba kembali.')
    } else {
      setSearchResults(data || [])

      if (!data || data.length === 0) {
        setSearchError('Data rekap tidak ditemukan.')
      }
    }

    setSearchLoading(false)
  }

  // Menandai seluruh notifikasi yang belum dibaca.
  async function handleMarkAllAsRead() {
    if (unreadCount === 0 || markingAllRead) return

    setMarkingAllRead(true)

    const readAt = new Date().toISOString()

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: readAt })
      .eq('recipient_id', user.id)
      .is('read_at', null)

    if (error) {
      console.error('Gagal menandai semua notifikasi:', error.message)
      setMarkingAllRead(false)
      return
    }

    setNotifications((current) =>
      current.map((item) =>
        item.read_at
          ? item
          : { ...item, read_at: readAt }
      )
    )

    setMarkingAllRead(false)
  }

  // Menghapus satu notifikasi.
  async function handleDeleteNotification(id) {
    if (deletingNotificationId || deletingAllNotifications) return
  
    const isConfirmed = await confirm({
      title: 'Hapus Notifikasi?',
      message: 'Apakah kamu yakin ingin menghapus notifikasi ini?',
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      variant: 'danger',
    })
  
    if (!isConfirmed) return
  
    setDeletingNotificationId(id)
  
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('recipient_id', user.id)
  
    if (error) {
      console.error('Gagal menghapus notifikasi:', error)
      notify('Gagal menghapus notifikasi.', 'error')
    } else {
      setNotifications((current) =>
        current.filter((item) => item.id !== id)
      )
      notify('Notifikasi berhasil dihapus.', 'success')
    }
  
    setDeletingNotificationId(null)
  }

  // Menghapus seluruh notifikasi milik admin.
  async function handleDeleteAllNotifications() {
    if (deletingAllNotifications || deletingNotificationId) return
  
    if (notifications.length === 0) {
      notify('Tidak ada notifikasi untuk dihapus.', 'info')
      return
    }
  
    const isConfirmed = await confirm({
      title: 'Hapus Semua Notifikasi?',
      message: 'Seluruh notifikasi pada akun ini akan dihapus secara permanen. Apakah kamu yakin?',
      confirmText: 'Ya, Hapus Semua',
      cancelText: 'Batal',
      variant: 'danger',
    })
  
    if (!isConfirmed) return
  
    setDeletingAllNotifications(true)
  
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('recipient_id', user.id)
  
    if (error) {
      console.error('Gagal menghapus semua notifikasi:', error)
      notify('Gagal menghapus semua notifikasi.', 'error')
    } else {
      setNotifications([])
      notify('Semua notifikasi berhasil dihapus.', 'success')
    }
  
    setDeletingAllNotifications(false)
  }

  async function handleLogout() {
    const { error } = await logout()

    if (error) {
      console.error('Gagal keluar:', error.message)
      return
    }

    navigate('/login', { replace: true })
  }

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0]

    // Supaya file yang sama tetap bisa dipilih kembali.
    event.target.value = ''

    if (!file) return

    setAvatarError('')
    setAvatarLoading(true)

    const { error } = await updateProfileAvatar(file)

    if (error) {
      setAvatarError(error.message || 'Gagal mengunggah foto profil.')
    }

    setAvatarLoading(false)
  }

  function formatNotificationDate(date) {
    return new Date(date).toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  function formatRecapDate(date) {
    if (!date) return '-'

    return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur md:px-8">

      {/* Judul halaman */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Buka menu"
        >
          <Menu size={22} />
        </button>

        <div>
          <h2 className="text-lg font-bold text-slate-800 md:text-xl">
            {title || 'Beranda'}
          </h2>

          <p className="hidden text-xs text-slate-500 sm:block">
            {subtitle || 'Sistem Informasi Perekapan Kesehatan'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-4">

        {/* Tanggal */}
        <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:flex">
          <CalendarDays size={15} />
          <span>{today}</span>
        </div>

        {/* Pencarian */}
        <div className="relative">
          <button
            onClick={() => {
              setSearchOpen(!searchOpen)
              setNotificationOpen(false)
              setProfileOpen(false)
            }}
            className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
            aria-label="Cari"
          >
            <Search size={19} />
          </button>

          {searchOpen && (
            <div className="absolute right-0 top-12 z-50 w-[320px] rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:w-[400px]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-slate-800">
                  Cari Data Rekap
                </h3>

                <button
                  onClick={() => setSearchOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSearch}>
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 focus-within:border-[#1E3A5F]">
                  <Search size={17} className="text-slate-400" />

                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Nama sekolah, lokasi, desa..."
                    className="min-w-0 flex-1 text-sm outline-none"
                  />

                  <button
                    type="submit"
                    disabled={searchLoading}
                    className="rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#294D78] disabled:opacity-50"
                  >
                    Cari
                  </button>
                </div>
              </form>

              {searchLoading && (
                <div className="flex items-center justify-center gap-2 py-5 text-sm text-slate-500">
                  <LoaderCircle size={17} className="animate-spin" />
                  Mencari data...
                </div>
              )}

              {!searchLoading && searchError && (
                <p className="py-4 text-center text-sm text-slate-500">
                  {searchError}
                </p>
              )}

              {!searchLoading && searchResults.length > 0 && (
                <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSearchOpen(false)
                        navigate('/data-rekap')
                      }}
                      className="w-full rounded-lg border border-slate-100 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50"
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="rounded-md bg-[#E8F1FA] px-2 py-1 text-[10px] font-bold text-[#1E3A5F]">
                          {item.module?.toUpperCase()}
                        </span>

                        <span className="text-[11px] text-slate-400">
                          {formatRecapDate(item.recap_date)}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-800">
                        {item.school_name || item.activity_location || 'Tanpa nama'}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.activity_location || item.village || '-'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifikasi khusus Admin */}
        {isAdmin && (
          <div className="relative">
            <button
              onClick={() => {
                const nextOpen = !notificationOpen

                setNotificationOpen(nextOpen)
                setSearchOpen(false)
                setProfileOpen(false)

                if (nextOpen) loadNotifications()
              }}
              className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
              aria-label="Notifikasi"
            >
              <Bell size={19} />

              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-12 z-50 w-[320px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-[380px]">

                {/* Header notifikasi */}
                <div className="border-b border-slate-100 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        Notifikasi
                      </h3>

                      <p className="text-[11px] text-slate-500">
                        {unreadCount} belum dibaca
                      </p>
                    </div>

                    <button
                      onClick={loadNotifications}
                      disabled={notificationLoading}
                      className="text-xs font-medium text-[#1E3A5F] hover:underline disabled:opacity-50"
                    >
                      Perbarui
                    </button>
                  </div>

                  {/* Tandai semua sudah dibaca */}
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllAsRead}
                      disabled={markingAllRead}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#1E3A5F] px-3 py-2 text-xs font-semibold text-[#1E3A5F] transition hover:bg-[#E8F1FA] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {markingAllRead ? (
                        <>
                          <LoaderCircle size={15} className="animate-spin" />
                          Memperbarui semua...
                        </>
                      ) : (
                        <>
                          <CheckCheck size={15} />
                          Tandai semua sudah dibaca
                        </>
                      )}
                    </button>
                  )}

                  {notifications.length > 0 && (
                    <button
                      onClick={handleDeleteAllNotifications}
                      disabled={deletingAllNotifications || deletingNotificationId !== null}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      {deletingAllNotifications ? (
                        <>
                          <LoaderCircle size={15} className="animate-spin" />
                          Menghapus semua...
                        </>
                      ) : (
                        <>
                          <Trash2 size={15} />
                          Hapus Semua Notifikasi
                        </>
                      )}
                    </button>
                  )}
                </div>

                {notificationError && (
                  <p className="mx-4 mt-3 rounded-lg bg-red-50 p-2 text-xs text-red-600">
                    {notificationError}
                  </p>
                )}

                {/* Daftar notifikasi */}
                <div className="max-h-[380px] overflow-y-auto">
                  {notificationLoading ? (
                    <div className="flex justify-center py-8">
                      <LoaderCircle size={20} className="animate-spin text-slate-400" />
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="py-10 text-center">
                      <Bell size={25} className="mx-auto mb-2 text-slate-300" />

                      <p className="text-sm text-slate-500">
                        Belum ada notifikasi.
                      </p>
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`border-b border-slate-100 px-4 py-3 transition ${
                          !item.read_at ? 'bg-blue-50/60' : 'bg-white'
                          }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-1 rounded-full bg-[#E8F1FA] p-2 text-[#1E3A5F]">
                            <Bell size={15} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-800">
                                {item.title}
                              </p>

                              {!item.read_at && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                              )}
                            </div>

                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {item.message}
                            </p>

                            <p className="mt-2 text-[10px] text-slate-400">
                              {item.module?.toUpperCase()} · {formatNotificationDate(item.created_at)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteNotification(item.id)}
                            disabled={deletingNotificationId !== null || deletingAllNotifications}
                            title="Hapus notifikasi"
                            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          >
                            {deletingNotificationId === item.id ? (
                              <LoaderCircle size={16} className="animate-spin" />
                            ) : (
                              <Trash2 size={16} />
                            )}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="hidden h-9 w-px bg-slate-200 md:block" />

        {/* Profil pengguna */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => {
              setProfileOpen(!profileOpen)
              setSearchOpen(false)
              setNotificationOpen(false)
              setAvatarError('')
            }}
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#E8F1FA] text-sm font-bold text-[#1E3A5F] hover:ring-2 hover:ring-blue-100"
            aria-label="Profil pengguna"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Foto profil"
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 z-50 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">

              {/* Informasi profil */}
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E8F1FA] text-lg font-bold text-[#1E3A5F]">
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

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {userName}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {roleLabel}
                  </p>

                  <p className="mt-1 truncate text-[11px] text-slate-400">
                    {user?.email}
                  </p>
                </div>
              </div>

              {/* Pilih foto */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarLoading}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#1E3A5F] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {avatarLoading ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" />
                    Mengunggah foto...
                  </>
                ) : (
                  <>
                    <Camera size={17} />
                    {profile?.avatar_url ? 'Ganti Foto Profil' : 'Tambahkan Foto Profil'}
                  </>
                )}
              </button>

              <p className="mt-2 text-center text-[10px] text-slate-400">
                JPG, PNG, atau WEBP. Maksimal 5 MB.
              </p>

              {avatarError && (
                <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {avatarError}
                </p>
              )}

              {/* Keluar */}
              <button
                onClick={handleLogout}
                className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <LogOut size={17} />
                Keluar
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  )
}
