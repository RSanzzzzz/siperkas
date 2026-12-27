
import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Header from '../components/Header'

const pageInfo = {
  '/': {
    title: 'Beranda',
    subtitle: 'Ringkasan aktivitas perekapan kesehatan',
  },
  '/pkgs': {
    title: 'Rekap PKGS',
    subtitle: 'Pengelolaan data rekap pemeriksaan kesehatan sekolah',
  },
  '/ckg': {
    title: 'Rekap CKG',
    subtitle: 'Pengelolaan data Cek Kesehatan Gratis',
  },
  '/data-rekap': {
    title: 'Data Rekap',
    subtitle: 'Daftar seluruh data rekap kesehatan',
  },
  '/laporan': {
    title: 'Laporan',
    subtitle: 'Laporan dan hasil rekapitulasi kesehatan',
  },
  '/arsip': {
    title: 'Arsip Tahunan',
    subtitle: 'Arsip data rekap berdasarkan tahun',
  },
  '/petugas': {
    title: 'Petugas',
    subtitle: 'Pengelolaan akun petugas',
  },
  '/sinkronisasi': {
    title: 'Sinkronisasi',
    subtitle: 'Status pencadangan data Google Sheets',
  },
}

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const currentPage = pageInfo[location.pathname] || pageInfo['/']

  function handleNavigate(path) {
    navigate(path)
    setSidebarOpen(false)
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {sidebarOpen && (
        <button
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu"
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar
          activePath={location.pathname}
          onNavigate={handleNavigate}
          isOpen={sidebarOpen}
        />
      </div>

      <div className="min-h-screen lg:pl-64">
        <Header
          title={currentPage.title}
          subtitle={currentPage.subtitle}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="p-5 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
