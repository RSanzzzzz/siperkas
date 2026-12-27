
import { Bell, CalendarDays, Menu, Search } from 'lucide-react'

export default function Header({ title, subtitle, onMenuClick }) {
  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur md:px-8">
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
        <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:flex">
          <CalendarDays size={15} />
          <span>{today}</span>
        </div>

        <button
          className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
          aria-label="Cari"
        >
          <Search size={19} />
        </button>

        <button
          className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
          aria-label="Notifikasi"
        >
          <Bell size={19} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>

        <div className="hidden h-9 w-px bg-slate-200 md:block" />

        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8F1FA] text-sm font-bold text-[#1E3A5F]">
          P
        </div>
      </div>
    </header>
  )
}
