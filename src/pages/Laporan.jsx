
import { useEffect, useMemo, useState } from 'react'
import {
    CalendarDays,
    RefreshCw,
    FileBarChart,
    Activity,
    School,
    Users,
    MapPin,
    ClipboardList,
} from 'lucide-react'
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts'
import { supabase } from '../services/supabase'

const desaOptions = [
    'Desa Singaparna',
    'Desa Sukamulya',
    'Desa Cintaraja',
    'Desa Cikunir',
    'Desa Cikadongdong',
    'Luar Wilayah',
]

function formatNumber(value) {
    return Number(value || 0).toLocaleString('id-ID')
}

function getIndicatorNumber(item, key) {
    const value = item.indicators?.[key]

    if (value === '' || value === null || value === undefined) {
        return 0
    }

    const number = Number(value)
    return Number.isFinite(number) ? number : 0
}

// Menghitung total HT + DM + HT dan DM.
// Menggunakan nilai tersimpan jika tersedia, atau menghitung ulang
// untuk mengakomodasi data lama.
function getCKGTotalHasil(item) {
    const stored = item.indicators?.total_hasil_pemeriksaan

    if (stored !== '' && stored !== null && stored !== undefined) {
        const number = Number(stored)
        if (Number.isFinite(number)) return number
    }

    const keys = ['ht', 'dm', 'ht_dm']
    const values = keys.map((key) => item.indicators?.[key])

    if (values.every((value) => value === '' || value === null || value === undefined)) {
        return 0
    }

    return values.reduce((total, value) => {
        if (value === '' || value === null || value === undefined) {
            return total
        }

        const number = Number(value)
        return total + (Number.isFinite(number) ? number : 0)
    }, 0)
}

function SummaryCard({ title, value, description, icon: Icon, color }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm font-medium text-slate-500">{title}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-800">
                        {formatNumber(value)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{description}</p>
                </div>

                <div className={`rounded-xl p-3 ${color}`}>
                    <Icon size={22} />
                </div>
            </div>
        </div>
    )
}

export default function Laporan() {
    const [data, setData] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [moduleFilter, setModuleFilter] = useState('SEMUA')
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')
    const [villageFilter, setVillageFilter] = useState('')

    async function fetchData() {
        setLoading(true)
        setError('')

        const { data: result, error: fetchError } = await supabase
            .from('recaps')
            .select('*')
            .order('recap_date', { ascending: true })

        if (fetchError) {
            setError(fetchError.message)
            setData([])
        } else {
            setData(result || [])
        }

        setLoading(false)
    }

    useEffect(() => {
        fetchData()
    }, [])

    const filteredData = useMemo(() => {
        return data.filter((item) => {
            const matchModule =
                moduleFilter === 'SEMUA' || item.module === moduleFilter

            const matchStart =
                !startDate || item.recap_date >= startDate

            const matchEnd =
                !endDate || item.recap_date <= endDate

            const matchVillage =
                moduleFilter !== 'CKG' ||
                !villageFilter ||
                item.village === villageFilter

            return matchModule && matchStart && matchEnd && matchVillage
        })
    }, [data, moduleFilter, startDate, endDate, villageFilter])

    const pkgsData = filteredData.filter((item) => item.module === 'PKGS')
    const ckgData = filteredData.filter((item) => item.module === 'CKG')

    const totalDiperiksa = filteredData.reduce(
        (total, item) => total + Number(item.participants_examined || 0),
        0
    )

    const totalRujukan = filteredData.reduce(
        (total, item) => total + Number(item.referral_count || 0),
        0
    )

    const totalSekolah = new Set(
        pkgsData.map((item) => item.school_name).filter(Boolean)
    ).size

    const totalDesa = new Set(
        ckgData.map((item) => item.village).filter(Boolean)
    ).size

    // Total peserta yang diperiksa pada kegiatan CKG.
    const totalDiperiksaCKG = ckgData.reduce(
        (total, item) => total + Number(item.participants_examined || 0),
        0
    )

    const totalSasaranLaki = pkgsData.reduce(
        (total, item) => total + getIndicatorNumber(item, 'sasaran_laki_laki'),
        0
    )

    const totalSasaranPerempuan = pkgsData.reduce(
        (total, item) => total + getIndicatorNumber(item, 'sasaran_perempuan'),
        0
    )

    // Total seluruh indikator CKG.
    const totalCKG = useMemo(() => {
        const fields = [
            'sasaran',
            'sudah_didaftarkan',
            'sudah_diinput_sebelumnya',
            'diinput_faskes_lain',
            'tidak_valid',
            'ht',
            'dm',
            'ht_dm',
        ]

        const result = Object.fromEntries(
            fields.map((field) => [
                field,
                ckgData.reduce(
                    (total, item) => total + getIndicatorNumber(item, field),
                    0
                ),
            ])
        )

        result.total_hasil_pemeriksaan = ckgData.reduce(
            (total, item) => total + getCKGTotalHasil(item),
            0
        )

        return result
    }, [ckgData])

    const chartData = useMemo(() => {
        const grouped = {}

        filteredData.forEach((item) => {
            if (!item.recap_date) return

            const month = item.recap_date.slice(0, 7)

            if (!grouped[month]) {
                grouped[month] = {
                    month,
                    PKGS: 0,
                    CKG: 0,
                }
            }

            if (item.module === 'PKGS') grouped[month].PKGS += 1
            if (item.module === 'CKG') grouped[month].CKG += 1
        })

        return Object.values(grouped)
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((item) => {
                const [year, month] = item.month.split('-')

                const monthName = new Date(
                    Number(year),
                    Number(month) - 1,
                    1
                ).toLocaleDateString('id-ID', {
                    month: 'short',
                    year: 'numeric',
                })

                return {
                    ...item,
                    month: monthName,
                }
            })
    }, [filteredData])

    // Mengambil seluruh nama indikator PKGS dari data yang tersedia.
    const pkgsIndicatorKeys = useMemo(() => {
        const keys = new Set([
            'sasaran_laki_laki',
            'sasaran_perempuan',
            'diperiksa_laki_laki',
            'diperiksa_perempuan',
        ])

        pkgsData.forEach((item) => {
            Object.keys(item.indicators || {}).forEach((key) => {
                keys.add(key)
            })
        })

        return Array.from(keys)
    }, [pkgsData])

    // Mengubah nama field menjadi label tabel.
    function formatIndicatorLabel(key) {
        return key
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
    }

    // Rekapitulasi CKG berdasarkan desa.
    const villageSummary = useMemo(() => {
        const grouped = {}

        ckgData.forEach((item) => {
            const village = item.village || 'Belum ditentukan'

            if (!grouped[village]) {
                grouped[village] = {
                    village,
                    activities: 0,
                    sasaran: 0,
                    participants: 0,
                    sudahDidaftarkan: 0,
                    sudahDiinputSebelumnya: 0,
                    diinputFaskesLain: 0,
                    tidakValid: 0,
                    ht: 0,
                    dm: 0,
                    htDm: 0,
                    totalHasil: 0,
                    referrals: 0,
                }
            }

            const summary = grouped[village]

            summary.activities += 1
            summary.sasaran += getIndicatorNumber(item, 'sasaran')
            summary.participants += Number(item.participants_examined || 0)
            summary.sudahDidaftarkan += getIndicatorNumber(item, 'sudah_didaftarkan')
            summary.sudahDiinputSebelumnya += getIndicatorNumber(item, 'sudah_diinput_sebelumnya')
            summary.diinputFaskesLain += getIndicatorNumber(item, 'diinput_faskes_lain')
            summary.tidakValid += getIndicatorNumber(item, 'tidak_valid')
            summary.ht += getIndicatorNumber(item, 'ht')
            summary.dm += getIndicatorNumber(item, 'dm')
            summary.htDm += getIndicatorNumber(item, 'ht_dm')
            summary.totalHasil += getCKGTotalHasil(item)
            summary.referrals += Number(item.referral_count || 0)
        })

        return Object.values(grouped).sort(
            (a, b) => b.activities - a.activities
        )
    }, [ckgData])

    // Rekapitulasi bulanan.
    const monthlySummary = useMemo(() => {
        const grouped = {}

        filteredData.forEach((item) => {
            if (!item.recap_date) return

            const month = item.recap_date.slice(0, 7)

            if (!grouped[month]) {
                grouped[month] = {
                    month,
                    PKGS: 0,
                    CKG: 0,
                    participants: 0,
                    referrals: 0,
                    sasaranCKG: 0,
                    ht: 0,
                    dm: 0,
                    htDm: 0,
                    totalHasil: 0,
                }
            }

            const summary = grouped[month]

            if (item.module === 'PKGS') {
                summary.PKGS += 1
            }

            if (item.module === 'CKG') {
                summary.CKG += 1
                summary.sasaranCKG += getIndicatorNumber(item, 'sasaran')
                summary.ht += getIndicatorNumber(item, 'ht')
                summary.dm += getIndicatorNumber(item, 'dm')
                summary.htDm += getIndicatorNumber(item, 'ht_dm')
                summary.totalHasil += getCKGTotalHasil(item)
            }

            summary.participants += Number(item.participants_examined || 0)
            summary.referrals += Number(item.referral_count || 0)
        })

        return Object.values(grouped).sort(
            (a, b) => b.month.localeCompare(a.month)
        )
    }, [filteredData])

    const showPKGS = moduleFilter !== 'CKG'
    const showCKG = moduleFilter !== 'PKGS'

    return (
        <div className="space-y-6">
            {/* Judul */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-[#1E3A5F]">
                        Laporan dan Rekapitulasi
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Ringkasan dan perkembangan kegiatan PKGS dan CKG.
                    </p>
                </div>

                <button
                    onClick={fetchData}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    Muat Ulang
                </button>
            </div>

            {/* Filter */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-4 flex items-center gap-2">
                    <CalendarDays size={19} className="text-[#1E3A5F]" />
                    <h2 className="font-semibold text-slate-800">
                        Filter Laporan
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Jenis Rekap
                        </label>
                        <select
                            value={moduleFilter}
                            onChange={(e) => {
                                setModuleFilter(e.target.value)
                                setVillageFilter('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                        >
                            <option value="SEMUA">Semua Rekap</option>
                            <option value="PKGS">PKGS</option>
                            <option value="CKG">CKG</option>
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Tanggal Mulai
                        </label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Tanggal Akhir
                        </label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-600">
                            Desa CKG
                        </label>
                        <select
                            value={villageFilter}
                            onChange={(e) => setVillageFilter(e.target.value)}
                            disabled={moduleFilter !== 'CKG'}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm disabled:bg-slate-100"
                        >
                            <option value="">Semua Desa</option>
                            {desaOptions.map((desa) => (
                                <option key={desa} value={desa}>
                                    {desa}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                    Filter diterapkan pada seluruh ringkasan, grafik, dan tabel laporan.
                </p>
            </div>

            {loading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                    Memuat laporan dari database...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                    Gagal mengambil laporan: {error}
                    <button
                        onClick={fetchData}
                        className="ml-2 font-semibold underline"
                    >
                        Coba lagi
                    </button>
                </div>
            ) : (
                <>
                    {/* Rekap PKGS dan CKG */}
                    <div className="space-y-4">
                        {/* Rekap PKGS */}
                        {showPKGS && (
                            <div className="rounded-2xl border border-green-200 bg-white p-5">
                                <div className="mb-4 flex items-center justify-between">
                                    <h2 className="font-semibold text-green-700">
                                        Rekap PKGS
                                    </h2>
                                    <School size={21} className="text-green-600" />
                                </div>

                                <p className="text-3xl font-bold text-slate-800">
                                    {formatNumber(pkgsData.length)}
                                </p>
                                <p className="text-sm text-slate-500">Jumlah kegiatan PKGS</p>

                                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="rounded-xl bg-green-50 p-3">
                                        <p className="text-xs text-slate-500">Sasaran Laki-laki</p>
                                        <p className="mt-1 text-xl font-bold text-green-700">
                                            {formatNumber(totalSasaranLaki)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-green-50 p-3">
                                        <p className="text-xs text-slate-500">Sasaran Perempuan</p>
                                        <p className="mt-1 text-xl font-bold text-green-700">
                                            {formatNumber(totalSasaranPerempuan)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">Sekolah berbeda</p>
                                        <p className="mt-1 text-xl font-bold text-slate-800">
                                            {formatNumber(totalSekolah)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Rekap CKG */}
                        {showCKG && (
                            <div className="rounded-2xl border border-teal-200 bg-white p-5">
                                <div className="mb-4 flex items-center justify-between">
                                    <h2 className="font-semibold text-teal-700">
                                        Rekap CKG
                                    </h2>
                                    <MapPin size={21} className="text-teal-600" />
                                </div>

                                <p className="text-3xl font-bold text-slate-800">
                                    {formatNumber(ckgData.length)}
                                </p>
                                <p className="text-sm text-slate-500">
                                    Jumlah kegiatan CKG
                                </p>

                                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="rounded-xl bg-teal-50 p-3">
                                        <p className="text-xs text-slate-500">
                                            Total Sasaran
                                        </p>
                                        <p className="mt-1 text-xl font-bold text-teal-700">
                                            {formatNumber(totalCKG.sasaran)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-teal-50 p-3">
                                        <p className="text-xs text-slate-500">
                                            Yang Diperiksa
                                        </p>
                                        <p className="mt-1 text-xl font-bold text-teal-700">
                                            {formatNumber(totalDiperiksaCKG)}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="text-xs text-slate-500">
                                            Desa Berbeda
                                        </p>
                                        <p className="mt-1 text-xl font-bold text-slate-800">
                                            {formatNumber(totalDesa)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Ringkasan Umum */}
                    <div>
                        <div className="mb-3 flex items-center gap-2">
                            <FileBarChart size={19} className="text-[#1E3A5F]" />
                            <h2 className="font-semibold text-slate-800">
                                Ringkasan {moduleFilter === 'SEMUA' ? 'Umum' : moduleFilter}
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <SummaryCard
                                title="Total Kegiatan"
                                value={filteredData.length}
                                description="Jumlah kegiatan sesuai filter"
                                icon={ClipboardList}
                                color="bg-blue-50 text-blue-700"
                            />

                            <SummaryCard
                                title="Total Diperiksa"
                                value={totalDiperiksa}
                                description="Jumlah peserta yang diperiksa"
                                icon={Users}
                                color="bg-green-50 text-green-700"
                            />

                            <SummaryCard
                                title="Total Rujukan"
                                value={totalRujukan}
                                description="Jumlah rujukan tercatat"
                                icon={Activity}
                                color="bg-red-50 text-red-700"
                            />

                            {showPKGS ? (
                                <SummaryCard
                                    title="Sekolah PKGS"
                                    value={totalSekolah}
                                    description="Sekolah berbeda yang tercatat"
                                    icon={School}
                                    color="bg-amber-50 text-amber-700"
                                />
                            ) : (
                                <SummaryCard
                                    title="Desa CKG"
                                    value={totalDesa}
                                    description="Wilayah berbeda yang tercatat"
                                    icon={MapPin}
                                    color="bg-teal-50 text-teal-700"
                                />
                            )}
                        </div>
                    </div>

                    {/* Grafik */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="mb-5">
                            <h2 className="font-semibold text-slate-800">
                                Grafik Kegiatan per Bulan
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                {moduleFilter === 'SEMUA'
                                    ? 'Perbandingan jumlah kegiatan PKGS dan CKG.'
                                    : `Jumlah kegiatan ${moduleFilter} setiap bulan.`}
                            </p>
                        </div>

                        {chartData.length === 0 ? (
                            <div className="py-12 text-center text-sm text-slate-500">
                                Belum ada data untuk ditampilkan.
                            </div>
                        ) : (
                            <div className="h-80 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={chartData}
                                        margin={{ top: 10, right: 15, left: 0, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Legend />

                                        {showPKGS && (
                                            <Bar
                                                dataKey="PKGS"
                                                name="PKGS"
                                                fill="#16A34A"
                                                radius={[5, 5, 0, 0]}
                                            />
                                        )}

                                        {showCKG && (
                                            <Bar
                                                dataKey="CKG"
                                                name="CKG"
                                                fill="#0F766E"
                                                radius={[5, 5, 0, 0]}
                                            />
                                        )}
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    {/* Tabel seluruh data PKGS */}
                    {showPKGS && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                            <div className="border-b border-slate-100 px-5 py-4">
                                <h2 className="font-semibold text-slate-800">
                                    Rekapitulasi Data PKGS
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Seluruh data kegiatan, identitas, sasaran, dan indikator pemeriksaan PKGS.
                                </p>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-max text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="whitespace-nowrap px-4 py-3">No.</th>
                                            <th className="whitespace-nowrap px-4 py-3">Tanggal</th>
                                            <th className="whitespace-nowrap px-4 py-3">Nama Sekolah</th>
                                            <th className="whitespace-nowrap px-4 py-3">Lokasi Kegiatan</th>
                                            <th className="whitespace-nowrap px-4 py-3">Desa</th>

                                            {pkgsIndicatorKeys.map((key) => (
                                                <th
                                                    key={key}
                                                    className="whitespace-nowrap px-4 py-3"
                                                >
                                                    {formatIndicatorLabel(key)}
                                                </th>
                                            ))}

                                            <th className="whitespace-nowrap px-4 py-3">
                                                Total Diperiksa
                                            </th>
                                            <th className="whitespace-nowrap px-4 py-3">
                                                Data Diinput
                                            </th>
                                            <th className="whitespace-nowrap px-4 py-3">
                                                Rujukan
                                            </th>
                                            {/* <th className="whitespace-nowrap px-4 py-3">
                                                Catatan
                                            </th>
                                            <th className="whitespace-nowrap px-4 py-3">
                                                Tindak Lanjut
                                            </th> */}
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {pkgsData.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={pkgsIndicatorKeys.length + 10}
                                                    className="px-5 py-8 text-center text-slate-500"
                                                >
                                                    Belum ada data PKGS.
                                                </td>
                                            </tr>
                                        ) : (
                                            pkgsData.map((item, index) => (
                                                <tr key={item.id}>
                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {index + 1}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {item.recap_date
                                                            ? new Date(
                                                                `${item.recap_date}T00:00:00`
                                                            ).toLocaleDateString('id-ID')
                                                            : '-'}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3 font-medium">
                                                        {item.school_name || '-'}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {item.activity_location || '-'}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {item.village || '-'}
                                                    </td>

                                                    {pkgsIndicatorKeys.map((key) => {
                                                        const value = item.indicators?.[key]

                                                        return (
                                                            <td
                                                                key={key}
                                                                className="whitespace-nowrap px-4 py-3"
                                                            >
                                                                {value === null ||
                                                                    value === undefined ||
                                                                    value === ''
                                                                    ? '-'
                                                                    : formatNumber(value)}
                                                            </td>
                                                        )
                                                    })}

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {formatNumber(item.participants_examined)}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {formatNumber(item.data_entered)}
                                                    </td>

                                                    <td className="whitespace-nowrap px-4 py-3">
                                                        {formatNumber(item.referral_count)}
                                                    </td>

                                                    {/* <td className="min-w-48 px-4 py-3">
                                                        {item.notes || '-'}
                                                    </td>

                                                    <td className="min-w-48 px-4 py-3">
                                                        {item.follow_up || '-'}
                                                    </td> */}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                                Menampilkan {formatNumber(pkgsData.length)} kegiatan PKGS.
                                Geser tabel ke kanan untuk melihat seluruh indikator.
                            </div>
                        </div>
                    )}

                    {/* Tabel CKG per desa */}
                    {showCKG && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                            <div className="border-b border-slate-100 px-5 py-4">
                                <h2 className="font-semibold text-slate-800">
                                    Rekapitulasi CKG per Desa
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Ringkasan sasaran, status penginputan, dan hasil pemeriksaan berdasarkan wilayah.
                                </p>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1250px] text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3">No.</th>
                                            <th className="px-4 py-3">Desa</th>
                                            <th className="px-4 py-3">Kegiatan</th>
                                            <th className="px-4 py-3">Sasaran</th>
                                            <th className="px-4 py-3">Diperiksa</th>
                                            <th className="px-4 py-3">Didaftarkan</th>
                                            <th className="px-4 py-3">Input Sebelumnya</th>
                                            <th className="px-4 py-3">Faskes Lain</th>
                                            <th className="px-4 py-3">Tidak Valid</th>
                                            <th className="px-4 py-3">HT</th>
                                            <th className="px-4 py-3">DM</th>
                                            <th className="px-4 py-3">HT dan DM</th>
                                            <th className="px-4 py-3">Total Hasil</th>
                                            <th className="px-4 py-3">Rujukan</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {villageSummary.length === 0 ? (
                                            <tr>
                                                <td colSpan="14" className="px-5 py-8 text-center text-slate-500">
                                                    Belum ada data CKG.
                                                </td>
                                            </tr>
                                        ) : (
                                            villageSummary.map((item, index) => (
                                                <tr key={item.village}>
                                                    <td className="px-4 py-3">{index + 1}</td>
                                                    <td className="px-4 py-3 font-medium">{item.village}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.activities)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.sasaran)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.participants)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.sudahDidaftarkan)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.sudahDiinputSebelumnya)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.diinputFaskesLain)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.tidakValid)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.ht)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.dm)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.htDm)}</td>
                                                    <td className="px-4 py-3 font-semibold">{formatNumber(item.totalHasil)}</td>
                                                    <td className="px-4 py-3">{formatNumber(item.referrals)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Tabel bulanan */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-100 px-5 py-4">
                            <h2 className="font-semibold text-slate-800">
                                Rekapitulasi {moduleFilter === 'SEMUA' ? 'per Bulan' : `${moduleFilter} per Bulan`}
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Jumlah kegiatan dan pemeriksaan setiap bulan.
                            </p>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3">Periode</th>
                                        {showPKGS && <th className="px-5 py-3">PKGS</th>}
                                        {showCKG && <th className="px-5 py-3">CKG</th>}
                                        {showCKG && <th className="px-5 py-3">Sasaran CKG</th>}
                                        <th className="px-5 py-3">Diperiksa</th>
                                        {showCKG && <th className="px-5 py-3">HT</th>}
                                        {showCKG && <th className="px-5 py-3">DM</th>}
                                        {showCKG && <th className="px-5 py-3">HT dan DM</th>}
                                        {showCKG && <th className="px-5 py-3">Total Hasil</th>}
                                        <th className="px-5 py-3">Rujukan</th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {monthlySummary.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={
                                                    3 +
                                                    Number(showPKGS) +
                                                    Number(showCKG) * 6
                                                }
                                                className="px-5 py-8 text-center text-slate-500"
                                            >
                                                Belum ada data laporan.
                                            </td>
                                        </tr>
                                    ) : (
                                        monthlySummary.map((item) => {
                                            const [year, month] = item.month.split('-')
                                            const monthName = new Date(
                                                Number(year),
                                                Number(month) - 1,
                                                1
                                            ).toLocaleDateString('id-ID', {
                                                month: 'long',
                                                year: 'numeric',
                                            })

                                            return (
                                                <tr key={item.month}>
                                                    <td className="px-5 py-3 font-medium">{monthName}</td>
                                                    {showPKGS && (
                                                        <td className="px-5 py-3">{formatNumber(item.PKGS)}</td>
                                                    )}
                                                    {showCKG && (
                                                        <td className="px-5 py-3">{formatNumber(item.CKG)}</td>
                                                    )}
                                                    {showCKG && (
                                                        <td className="px-5 py-3">{formatNumber(item.sasaranCKG)}</td>
                                                    )}
                                                    <td className="px-5 py-3">{formatNumber(item.participants)}</td>
                                                    {showCKG && (
                                                        <>
                                                            <td className="px-5 py-3">{formatNumber(item.ht)}</td>
                                                            <td className="px-5 py-3">{formatNumber(item.dm)}</td>
                                                            <td className="px-5 py-3">{formatNumber(item.htDm)}</td>
                                                            <td className="px-5 py-3 font-semibold">{formatNumber(item.totalHasil)}</td>
                                                        </>
                                                    )}
                                                    <td className="px-5 py-3">{formatNumber(item.referrals)}</td>
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <p className="text-xs text-slate-400">
                        Menampilkan {formatNumber(filteredData.length)} data rekap sesuai filter.
                        Nilai pemeriksaan dan rujukan dijumlahkan dari data yang terisi.
                    </p>
                </>
            )}
        </div>
    )
}
