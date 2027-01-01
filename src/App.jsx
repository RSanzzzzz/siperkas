import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import RekapPKGS from './pages/RekapPKGS'
import RekapCKG from './pages/RekapCKG'
import DataRekap from './pages/DataRekap'
import Login from './pages/Login'
import Laporan from './pages/Laporan'
import ArsipTahunan from './pages/ArsipTahunan'
import Petugas from './pages/Petugas'
import Sinkronisasi from './pages/Sinkronisasi'
import ProtectedRoute from './components/ProtectedRoute'
import NotificationProvider from './components/NotificationProvider'
import { useAuth } from './contexts/AuthContext'
import { useState, useCallback } from 'react'
import { Capacitor } from '@capacitor/core'
import SplashScreen from './SplashScreen'

function AdminRoute() {
  const { profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[#1E3A5F]" />
          <p className="text-sm text-slate-500">
            Memeriksa hak akses...
          </p>
        </div>
      </div>
    )
  }

  if (profile?.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function HalamanDalamPengembangan() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
      <h2 className="text-xl font-semibold text-slate-800">
        Halaman Dalam Pengembangan
      </h2>
      <p className="mt-2 text-sm text-slate-500">
        Fitur ini akan segera tersedia.
      </p>
    </div>
  )
}

export default function App() {
  const [splash, setSplash] = useState(Capacitor.isNativePlatform())
  const selesaiSplash = useCallback(() => setSplash(false), [])
  
  return (
    <NotificationProvider>
      {splash && <SplashScreen onDone={selesaiSplash} />}

      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Dashboard />} />

              <Route path="pkgs" element={<RekapPKGS />} />
              <Route path="ckg" element={<RekapCKG />} />
              <Route path="data-rekap" element={<DataRekap />} />

              <Route path="laporan" element={<Laporan />} />
              <Route path="arsip" element={<ArsipTahunan />} />

              {/* Khusus Admin */}
              <Route element={<AdminRoute />}>
                <Route path="petugas" element={<Petugas />} />
                <Route path="sinkronisasi" element={<Sinkronisasi />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </NotificationProvider>
  )
}
