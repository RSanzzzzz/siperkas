import { sections as pkgsSections } from './RekapPKGS'
import { sections as ckgSections } from './RekapCKG'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../services/supabase'
import {
    Archive,
    CalendarDays,
    ClipboardList,
    Users,
    Eye,
    X,
    RefreshCw,
} from 'lucide-react'

const formatDate = (date) => {
    if (!date) return '-'

    return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })
}

const formatNumber = (value) => {
    if (value === null || value === undefined || value === '') return '-'

    return Number(value).toLocaleString('id-ID')
}

function ArsipTahunan() {
    const [recaps, setRecaps] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [selectedYear, setSelectedYear] = useState(
        String(new Date().getFullYear())
    )
    const [moduleFilter, setModuleFilter] = useState('SEMUA')
    const [selectedRecap, setSelectedRecap] = useState(null)

    const fetchRecaps = async () => {
        setLoading(true)
        setError('')

        const { data, error } = await supabase
            .from('recaps')
            .select('*')
            .order('recap_date', { ascending: false })

        if (error) {
            setError('Gagal mengambil data arsip: ' + error.message)
            setRecaps([])
        } else {
            setRecaps(data || [])
        }

        setLoading(false)
    }

    useEffect(() => {
        fetchRecaps()
    }, [])

    const years = useMemo(() => {
        const availableYears = recaps
            .map((item) => item.recap_date?.slice(0, 4))
            .filter(Boolean)

        return [...new Set([
            String(new Date().getFullYear()),
            ...availableYears,
        ])].sort((a, b) => Number(b) - Number(a))
    }, [recaps])

    const filteredRecaps = useMemo(() => {
        return recaps.filter((item) => {
            const matchesYear = item.recap_date?.slice(0, 4) === selectedYear
            const matchesModule =
                moduleFilter === 'SEMUA' || item.module === moduleFilter

            return matchesYear && matchesModule
        })
    }, [recaps, selectedYear, moduleFilter])

    const pkgsCount = filteredRecaps.filter(
        (item) => item.module === 'PKGS'
    ).length

    const ckgCount = filteredRecaps.filter(
        (item) => item.module === 'CKG'
    ).length

    const sumField = (items, field) => {
        const values = items
            .map((item) => item[field])
            .filter((value) => value !== null && value !== undefined && value !== '')
            .map(Number)
            .filter(Number.isFinite)

        if (values.length === 0) return '-'

        return values.reduce((total, value) => total + value, 0)
            .toLocaleString('id-ID')
    }

    const getModuleName = (module) => {
        return module === 'PKGS' ? 'Rekap PKGS' : 'Rekap CKG'
    }

    const getIndicatorValue = (indicators, field) => {
        const value = indicators?.[field]

        if (value === null || value === undefined || value === '') {
            return '-'
        }

        if (typeof value === 'object') {
            return JSON.stringify(value)
        }

        return String(value)
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                        <Archive size={25} />
                    </div>

                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">
                            Arsip Tahunan
                        </h1>
                        <p className="text-sm text-slate-500">
                            Riwayat data rekap PKGS dan CKG berdasarkan tahun.
                        </p>
                    </div>
                </div>
            </div>

            {/* Filter */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Tahun Arsip
                        </label>

                        <div className="relative">
                            <CalendarDays
                                size={18}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3 outline-none focus:border-blue-500"
                            >
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        Tahun {year}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Jenis Rekap
                        </label>

                        <select
                            value={moduleFilter}
                            onChange={(e) => setModuleFilter(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 outline-none focus:border-blue-500"
                        >
                            <option value="SEMUA">Semua Rekap</option>
                            <option value="PKGS">Rekap PKGS</option>
                            <option value="CKG">Rekap CKG</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Ringkasan */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-500">Total Rekap</p>
                        <ClipboardList className="text-blue-600" size={22} />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-slate-800">
                        {filteredRecaps.length.toLocaleString('id-ID')}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                        Data tahun {selectedYear}
                    </p>
                </div>

                {(moduleFilter === 'SEMUA' || moduleFilter === 'PKGS') && (
                    <div className="rounded-2xl border border-green-200 bg-white p-5">
                        <p className="text-sm text-slate-500">Rekap PKGS</p>
                        <p className="mt-3 text-2xl font-bold text-green-700">
                            {pkgsCount.toLocaleString('id-ID')}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                            Jumlah rekap PKGS
                        </p>
                    </div>
                )}

                {(moduleFilter === 'SEMUA' || moduleFilter === 'CKG') && (
                    <div className="rounded-2xl border border-blue-200 bg-white p-5">
                        <p className="text-sm text-slate-500">Rekap CKG</p>
                        <p className="mt-3 text-2xl font-bold text-blue-700">
                            {ckgCount.toLocaleString('id-ID')}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                            Jumlah rekap CKG
                        </p>
                    </div>
                )}
            </div>

            {/* Ringkasan Peserta */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-4 flex items-center gap-2">
                    <Users size={20} className="text-slate-600" />
                    <h2 className="font-semibold text-slate-800">
                        Ringkasan Peserta Diperiksa
                    </h2>
                </div>

                <p className="text-2xl font-bold text-slate-800">
                    {sumField(filteredRecaps, 'participants_examined')}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                    Total peserta dari data yang memiliki angka tercatat.
                </p>
            </div>

            {/* Tabel Arsip */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                    <div>
                        <h2 className="font-semibold text-slate-800">
                            Daftar Arsip {selectedYear}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                            {filteredRecaps.length} data ditemukan
                        </p>
                    </div>

                    <button
                        onClick={fetchRecaps}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        Muat Ulang
                    </button>
                </div>

                {loading ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Memuat data arsip...
                    </div>
                ) : error ? (
                    <div className="p-8 text-center text-sm text-red-600">
                        {error}
                    </div>
                ) : filteredRecaps.length === 0 ? (
                    <div className="p-10 text-center">
                        <Archive size={35} className="mx-auto mb-3 text-slate-300" />
                        <p className="font-medium text-slate-600">
                            Belum ada arsip pada tahun {selectedYear}.
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                            Data rekap yang tersimpan akan muncul di sini.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[750px] text-left text-sm">
                            <thead className="bg-slate-50 text-slate-600">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">No.</th>
                                    <th className="px-5 py-3 font-semibold">Tanggal</th>
                                    <th className="px-5 py-3 font-semibold">Jenis Rekap</th>
                                    <th className="px-5 py-3 font-semibold">Sekolah</th>
                                    <th className="px-5 py-3 font-semibold">Lokasi</th>
                                    <th className="px-5 py-3 font-semibold">Peserta</th>
                                    <th className="px-5 py-3 text-center font-semibold">Aksi</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredRecaps.map((item, index) => (
                                    <tr key={item.id} className="hover:bg-slate-50">
                                        <td className="px-5 py-4">{index + 1}</td>

                                        <td className="whitespace-nowrap px-5 py-4">
                                            {formatDate(item.recap_date)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className={`rounded-full px-3 py-1 text-xs font-medium ${item.module === 'PKGS'
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-blue-100 text-blue-700'
                                                }`}>
                                                {item.module}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            {item.school_name || '-'}
                                        </td>

                                        <td className="px-5 py-4">
                                            {item.activity_location || item.village || '-'}
                                        </td>

                                        <td className="px-5 py-4">
                                            {formatNumber(item.participants_examined)}
                                        </td>

                                        <td className="px-5 py-4 text-center">
                                            <button
                                                onClick={() => setSelectedRecap(item)}
                                                className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100"
                                            >
                                                <Eye size={15} />
                                                Detail
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal Detail */}
            {selectedRecap && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setSelectedRecap(null)}
                >
                    <div
                        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white p-5">
                            <div>
                                <h2 className="font-bold text-slate-800">
                                    Detail {getModuleName(selectedRecap.module)}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    {formatDate(selectedRecap.recap_date)}
                                </p>
                            </div>

                            <button
                                onClick={() => setSelectedRecap(null)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="space-y-5 p-5">
                            <div>
                                <h3 className="mb-3 font-semibold text-slate-700">
                                    Identitas Kegiatan
                                </h3>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    {[
                                        ['Tanggal', formatDate(selectedRecap.recap_date)],
                                        ['Sekolah', selectedRecap.school_name],
                                        ['Lokasi Kegiatan', selectedRecap.activity_location],
                                        ['Desa', selectedRecap.village],
                                        ['Peserta Diperiksa', formatNumber(selectedRecap.participants_examined)],
                                        ['Data Dimasukkan', formatNumber(selectedRecap.data_entered)],
                                        ['Jumlah Rujukan', formatNumber(selectedRecap.referral_count)],
                                    ].map(([label, value]) => (
                                        <div key={label} className="rounded-xl bg-slate-50 p-3">
                                            <p className="text-xs text-slate-500">{label}</p>
                                            <p className="mt-1 text-sm font-medium text-slate-800">
                                                {value === null || value === undefined || value === ''
                                                    ? '-'
                                                    : value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>


                            <div>
                                <h3 className="mb-3 font-semibold text-slate-700">
                                    Indikator Rekap
                                </h3>

                                {(selectedRecap.module === 'PKGS'
                                    ? pkgsSections
                                    : ckgSections
                                ).map((section) => (
                                    <div
                                        key={section.title}
                                        className="mb-4 overflow-hidden rounded-xl border border-slate-200"
                                    >
                                        <div className="bg-slate-50 px-4 py-3">
                                            <h4 className="text-sm font-semibold text-slate-700">
                                                {section.title}
                                            </h4>
                                        </div>

                                        <div className="divide-y divide-slate-100">
                                            {section.fields.map((field) => (
                                                <div
                                                    key={field}
                                                    className="flex items-start justify-between gap-4 px-4 py-3"
                                                >
                                                    <span className="text-sm text-slate-600">
                                                        {field}
                                                    </span>

                                                    <span className="text-right text-sm font-semibold text-slate-800">
                                                        {getIndicatorValue(selectedRecap.indicators, field)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div>
                                <h3 className="mb-2 font-semibold text-slate-700">
                                    Catatan dan Tindak Lanjut
                                </h3>
                                <div className="space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                                    <div>
                                        <p className="text-xs text-slate-500">Catatan</p>
                                        <p className="mt-1 text-slate-700">
                                            {selectedRecap.notes || '-'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Tindak Lanjut</p>
                                        <p className="mt-1 text-slate-700">
                                            {selectedRecap.follow_up || '-'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default ArsipTahunan
