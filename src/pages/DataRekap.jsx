import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import { sections as pkgsSections } from './RekapPKGS'
import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase'
import {
  Search,
  RefreshCw,
  FileSpreadsheet,
  Eye,
  X,
  Pencil,
  Trash2,
  FileDown,
  FileText,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/NotificationProvider'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const desaOptions = [
  'Desa Singaparna',
  'Desa Sukamulya',
  'Desa Cintaraja',
  'Desa Cikunir',
  'Desa Cikadongdong',
  'Luar Wilayah',
]

const ckgFields = [
  'jenis_kegiatan',
  'sasaran',
  'sudah_didaftarkan',
  'sudah_diinput_sebelumnya',
  'diinput_faskes_lain',
  'tidak_valid',
  'ht',
  'dm',
  'ht_dm',
]

const ckgNumericFields = ckgFields.filter(
  (field) => field !== 'jenis_kegiatan'
)

function formatDate(date) {
  if (!date) return '-'

  return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function formatLabel(label) {
  return label
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize)
    )
  }

  return btoa(binary)
}

function getTotalHasilPemeriksaan(indicators = {}) {
  const values = [
    indicators.ht,
    indicators.dm,
    indicators.ht_dm,
  ]

  const hasValue = values.some(
    (value) => value !== '' && value !== null && value !== undefined
  )

  if (!hasValue) return ''

  return values.reduce((total, value) => {
    if (value === '' || value === null || value === undefined) {
      return total
    }

    return total + (Number(value) || 0)
  }, 0)
}

function IndicatorValue({ value }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-slate-400">Belum diisi</span>
  }

  if (typeof value === 'boolean') {
    return value ? 'Ya' : 'Tidak'
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return 'Belum diisi'

    return (
      <div className="space-y-2">
        {value.map((item, index) => (
          <div key={index} className="rounded-lg bg-slate-50 p-2">
            <IndicatorValue value={item} />
          </div>
        ))}
      </div>
    )
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value)

    if (entries.length === 0) return 'Belum diisi'

    return (
      <div className="space-y-2">
        {entries.map(([key, item]) => (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">
              {formatLabel(key)}
            </span>
            <div className="text-sm text-slate-800">
              <IndicatorValue value={item} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  return String(value)
}

function DetailItem({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="mb-1 text-xs font-medium text-slate-500">{label}</p>
      <div className="break-words text-sm font-medium text-slate-800">
        <IndicatorValue value={value} />
      </div>
    </div>
  )
}

function getAllIndicators(item) {
  if (item.module === 'CKG') {
    const indicators = Object.fromEntries(
      ckgFields.map((field) => [
        field,
        item.indicators?.[field] ?? '',
      ])
    )

    indicators.total_hasil_pemeriksaan =
      getTotalHasilPemeriksaan(indicators)

    return indicators
  }

  const fields = pkgsSections.flatMap((section) => section.fields)

  const extraFields = [
    'sasaran_laki_laki',
    'sasaran_perempuan',
    'diperiksa_laki_laki',
    'diperiksa_perempuan',
  ]

  return Object.fromEntries(
    [...new Set([...extraFields, ...fields])].map((field) => [
      field,
      item.indicators?.[field] ?? '',
    ])
  )
}

export default function DataRekap() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedData, setSelectedData] = useState(null)
  const [editData, setEditData] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const [moduleFilter, setModuleFilter] = useState('SEMUA')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [villageFilter, setVillageFilter] = useState('')
  const [search, setSearch] = useState('')

  const { user, profile } = useAuth()
  const { notify, confirm } = useNotification()

  async function fetchData() {
    setLoading(true)
    setError('')

    const { data: result, error: fetchError } = await supabase
      .from('recaps')
      .select('*')
      .order('recap_date', { ascending: false })

    if (fetchError) {
      setError(fetchError.message)
      setData([])
    } else {
      setData(result || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    // Ambil data pertama kali
    fetchData()
  
    // Dengarkan perubahan tabel recaps
    const channel = supabase
      .channel('data-rekap-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'recaps',
        },
        () => {
          fetchData()
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error('Koneksi Realtime Data Rekap gagal.')
        }
      })
  
    // Bersihkan koneksi ketika halaman ditinggalkan
    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const filteredData = data.filter((item) => {
    const matchModule =
      moduleFilter === 'SEMUA' || item.module === moduleFilter

    const matchStart = !startDate || item.recap_date >= startDate
    const matchEnd = !endDate || item.recap_date <= endDate

    const matchVillage =
      moduleFilter !== 'CKG' ||
      !villageFilter ||
      item.village === villageFilter

    const locationText = [
      item.school_name,
      item.activity_location,
      item.village,
      item.indicators?.jenis_kegiatan,
    ].filter(Boolean).join(' ').toLowerCase()

    const matchSearch =
      !search || locationText.includes(search.toLowerCase())

    return (
      matchModule &&
      matchStart &&
      matchEnd &&
      matchVillage &&
      matchSearch
    )
  })

  function getModuleFields(module) {
    if (module === 'CKG') {
      return [...ckgFields, 'total_hasil_pemeriksaan']
    }

    const extraFields = [
      'sasaran_laki_laki',
      'sasaran_perempuan',
      'diperiksa_laki_laki',
      'diperiksa_perempuan',
    ]

    const sectionFields = pkgsSections.flatMap(
      (section) => section.fields
    )

    return [...new Set([...extraFields, ...sectionFields])]
  }

  function exportValue(value) {
    if (value === null || value === undefined || value === '') {
      return '-'
    }

    if (typeof value === 'boolean') {
      return value ? 'Ya' : 'Tidak'
    }

    if (Array.isArray(value) || typeof value === 'object') {
      return JSON.stringify(value)
    }

    return String(value)
  }

  function getExportIndicators(item) {
    return getAllIndicators(item)
  }

  
  // =========================
  // EXPORT EXCEL
  // =========================
  async function handleExportExcel() {
    if (filteredData.length === 0) {
      notify('Tidak ada data untuk diekspor.', 'warning')
      return
    }

    const workbook = new ExcelJS.Workbook()

    workbook.creator = 'SIPERKAS'
    workbook.created = new Date()

    const headerColor = 'FF1E3A5F'

    function styleSheet(sheet) {
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getRow(1).height = 30

      sheet.getRow(1).eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: 'FFFFFFFF' },
          size: 10,
        }

        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: headerColor },
        }

        cell.alignment = {
          vertical: 'middle',
          horizontal: 'center',
          wrapText: true,
        }

        cell.border = {
          bottom: {
            style: 'thin',
            color: { argb: 'FFD1D5DB' },
          },
        }
      })

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return

        row.eachCell((cell) => {
          cell.alignment = {
            vertical: 'middle',
            wrapText: true,
          }

          cell.border = {
            bottom: {
              style: 'thin',
              color: { argb: 'FFE2E8F0' },
            },
          }
        })
      })

      if (sheet.columnCount > 0) {
        sheet.autoFilter = {
          from: 'A1',
          to: {
            row: 1,
            column: sheet.columnCount,
          },
        }
      }
    }

    // Fungsi untuk membuat sheet PKGS atau CKG
    function createModuleSheet(moduleData, module, sheetName) {
      const sheet = workbook.addWorksheet(sheetName)

      const indicatorFields = getModuleFields(module)

      const columns = [
        { header: 'No', key: 'no', width: 8 },
        { header: 'Tanggal', key: 'date', width: 18 },
        ...(module === 'PKGS'
          ? [{ header: 'Nama Sekolah', key: 'school', width: 25 }]
          : [{ header: 'Jenis Kegiatan', key: 'activity', width: 25 }]),
        { header: 'Lokasi Kegiatan', key: 'location', width: 25 },
        { header: 'Desa', key: 'village', width: 22 },
        { header: 'Jumlah Diperiksa', key: 'participants', width: 18 },
        ...(module === 'PKGS'
          ? [{ header: 'Jumlah Data Diinput', key: 'entered', width: 18 }]
          : []),
        { header: 'Jumlah Rujukan', key: 'referral', width: 16 },
        { header: 'Catatan', key: 'notes', width: 30 },
        { header: 'Tindak Lanjut', key: 'followup', width: 30 },
        { header: 'Dibuat Oleh (ID)', key: 'created_by', width: 35 },
        ...indicatorFields.map((field) => ({
          header: formatLabel(field),
          key: field,
          width: 20,
        })),
      ]

      sheet.columns = columns

      moduleData.forEach((item, index) => {
        const indicators = getExportIndicators(item)

        const row = {
          no: index + 1,
          date: item.recap_date || '',
          school: item.school_name || '',
          activity: item.indicators?.jenis_kegiatan || '',
          location: item.activity_location || '',
          village: item.village || '',
          participants: item.participants_examined ?? '',
          entered: item.data_entered ?? '',
          referral: item.referral_count ?? '',
          notes: item.notes || '',
          followup: item.follow_up || '',
          created_by: item.created_by || '',
        }

        indicatorFields.forEach((field) => {
          row[field] = exportValue(indicators[field])
        })

        sheet.addRow(row)
      })

      styleSheet(sheet)

      return sheet
    }

    // SHEET 1: DATA REKAP UMUM
    const recapSheet = workbook.addWorksheet('Data Rekap')

    recapSheet.columns = [
      { header: 'No', key: 'no', width: 8 },
      { header: 'Jenis Rekap', key: 'module', width: 15 },
      { header: 'Tanggal', key: 'date', width: 18 },
      { header: 'Nama Sekolah', key: 'school', width: 25 },
      { header: 'Jenis Kegiatan', key: 'activity', width: 25 },
      { header: 'Lokasi Kegiatan', key: 'location', width: 25 },
      { header: 'Desa', key: 'village', width: 22 },
      { header: 'Jumlah Diperiksa', key: 'participants', width: 18 },
      { header: 'Jumlah Data Diinput', key: 'entered', width: 18 },
      { header: 'Jumlah Rujukan', key: 'referral', width: 16 },
      { header: 'Catatan', key: 'notes', width: 35 },
      { header: 'Tindak Lanjut', key: 'followup', width: 35 },
      { header: 'Dibuat Oleh (ID)', key: 'created_by', width: 35 },
      { header: 'Dibuat Pada', key: 'created_at', width: 24 },
      { header: 'Diperbarui Pada', key: 'updated_at', width: 24 },
    ]

    filteredData.forEach((item, index) => {
      recapSheet.addRow({
        no: index + 1,
        module: item.module,
        date: item.recap_date || '',
        school: item.school_name || '',
        activity: item.indicators?.jenis_kegiatan || '',
        location: item.activity_location || '',
        village: item.village || '',
        participants: item.participants_examined ?? '',
        entered: item.data_entered ?? '',
        referral: item.referral_count ?? '',
        notes: item.notes || '',
        followup: item.follow_up || '',
        created_by: item.created_by || '',
        created_at: item.created_at || '',
        updated_at: item.updated_at || '',
      })
    })

    styleSheet(recapSheet)

    // SHEET 2: DATA PKGS
    const pkgsData = filteredData.filter(
      (item) => item.module === 'PKGS'
    )

    createModuleSheet(pkgsData, 'PKGS', 'Data PKGS')

    // SHEET 3: RINGKASAN CKG
    const ckgData = filteredData.filter(
      (item) => item.module === 'CKG'
    )

    if (ckgData.length > 0) {
      createModuleSheet(
        ckgData,
        'CKG',
        'Data CKG'
      )

      // SHEET TERPISAH BERDASARKAN DESA
      desaOptions.forEach((desa) => {
        const villageData = ckgData.filter(
          (item) => item.village === desa
        )

        // Sheet hanya dibuat jika ada data
        if (villageData.length === 0) return

        const shortVillageName = desa
          .replace(/^Desa\s+/i, '')
          .replace(/\s+/g, ' ')

        createModuleSheet(
          villageData,
          'CKG',
          `CKG - ${shortVillageName}`
        )
      })

      // Data dengan nama desa di luar daftar pilihan
      const otherVillageData = ckgData.filter(
        (item) => !desaOptions.includes(item.village)
      )

      if (otherVillageData.length > 0) {
        createModuleSheet(
          otherVillageData,
          'CKG',
          'CKG - Lainnya'
        )
      }
    }

    // DOWNLOAD FILE EXCEL
    const buffer = await workbook.xlsx.writeBuffer()

    const fileName = `Data-Rekap-SIPERKAS-${new Date().toISOString().slice(0, 10)}.xlsx`

    if (Capacitor.isNativePlatform()) {
      try {
        const base64Data = arrayBufferToBase64(buffer)

        const file = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        })

        await Share.share({
          title: 'Export Data Rekap SIPERKAS',
          text: 'File Excel Data Rekap SIPERKAS',
          url: file.uri,
          dialogTitle: 'Simpan atau bagikan file Excel',
        })
      } catch (error) {
        console.error('EXPORT EXCEL ERROR:', error)
        notify('Gagal mengekspor file Excel.', 'error')
      }

      return
    }

    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = fileName
    link.click()

    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // =========================
  // EXPORT PDF
  // =========================
  async function handleExportPDF() {
    if (filteredData.length === 0) {
      notify('Tidak ada data untuk diekspor.', 'warning')
      return
    }

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    })

    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()

    const margin = 10
    const usableWidth = pageWidth - margin * 2

    let y = 15

    function drawTitle(title, subtitle = '') {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(15)
      doc.setTextColor(30, 58, 95)

      doc.text(title, margin, y)
      y += 7

      if (subtitle) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        doc.setTextColor(80, 80, 80)

        doc.text(subtitle, margin, y)
        y += 6
      }

      doc.setDrawColor(30, 58, 95)
      doc.line(margin, y, pageWidth - margin, y)

      y += 5
    }

    function drawSectionTitle(title) {
      if (y > pageHeight - 25) {
        doc.addPage()
        y = 15
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(30, 58, 95)

      doc.text(title, margin, y)
      y += 6
    }

    function drawTable(headers, rows, widths) {
      const padding = 2
      const headerHeight = 8
      const fontSize = 8
      const lineHeight = 3.8

      function drawTableHeader() {
        doc.setFillColor(30, 58, 95)
        doc.setDrawColor(210, 218, 228)
        doc.setTextColor(255, 255, 255)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(fontSize)

        let x = margin

        headers.forEach((header, index) => {
          doc.rect(x, y, widths[index], headerHeight, 'FD')

          const lines = doc.splitTextToSize(
            String(header),
            widths[index] - padding * 2
          )

          doc.text(lines, x + padding, y + 5)
          x += widths[index]
        })

        y += headerHeight
      }

      drawTableHeader()

      rows.forEach((row) => {
        const cellLines = row.map((value, index) =>
          doc.splitTextToSize(
            exportValue(value),
            widths[index] - padding * 2
          )
        )

        const maxLines = Math.max(
          1,
          ...cellLines.map((lines) => lines.length)
        )

        const rowHeight = Math.max(
          7,
          maxLines * lineHeight + padding * 2
        )

        if (y + rowHeight > pageHeight - 12) {
          doc.addPage()
          y = 15
          drawTableHeader()
        }

        let x = margin

        doc.setDrawColor(210, 218, 228)
        doc.setTextColor(40, 40, 40)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(fontSize)

        cellLines.forEach((lines, index) => {
          doc.setFillColor(255, 255, 255)
          doc.rect(x, y, widths[index], rowHeight, 'FD')
          doc.text(lines, x + padding, y + padding + 3)
          x += widths[index]
        })

        y += rowHeight
      })

      y += 5
    }

    // HALAMAN PEMBUKA
    drawTitle(
      'LAPORAN DATA REKAP SIPERKAS',
      `Tanggal ekspor: ${new Date().toLocaleDateString('id-ID')} | Total data: ${filteredData.length} rekap`
    )

    const filterRows = [
      ['Jenis Rekap', moduleFilter === 'SEMUA' ? 'Semua Rekap' : moduleFilter],
      ['Periode', `${startDate || 'Awal'} sampai ${endDate || 'Sekarang'}`],
      ['Desa CKG', moduleFilter === 'CKG' && villageFilter ? villageFilter : 'Semua Desa'],
    ]

    drawSectionTitle('INFORMASI FILTER')

    drawTable(
      ['Keterangan', 'Nilai'],
      filterRows,
      [45, usableWidth - 45]
    )

    // DAFTAR DATA REKAP
    drawSectionTitle('DAFTAR DATA REKAP')

    const recapRows = filteredData.map((item, index) => [
      index + 1,
      item.module,
      formatDate(item.recap_date),
      item.module === 'PKGS'
        ? item.school_name || '-'
        : item.indicators?.jenis_kegiatan || '-',
      item.activity_location || '-',
      item.village || '-',
      item.participants_examined ?? '-',
      item.referral_count ?? '-',
    ])

    drawTable(
      [
        'No',
        'Jenis',
        'Tanggal',
        'Sekolah / Kegiatan',
        'Lokasi Kegiatan',
        'Desa',
        'Diperiksa',
        'Rujukan',
      ],
      recapRows,
      [9, 16, 24, 40, 40, 30, 20, 18]
    )

    // DETAIL PKGS DAN CKG
    ;['PKGS', 'CKG'].forEach((module) => {
      const moduleData = filteredData.filter(
        (item) => item.module === module
      )

      if (moduleData.length === 0) return

      doc.addPage()
      y = 15

      drawTitle(
        `DETAIL REKAP ${module}`,
        `Jumlah data: ${moduleData.length} rekap`
      )

      moduleData.forEach((item, index) => {
        if (y > pageHeight - 45) {
          doc.addPage()
          y = 15
        }

        drawSectionTitle(`REKAP ${module} - ${index + 1}`)

        const identityRows = [
          ['Tanggal Rekap', formatDate(item.recap_date)],
          ...(module === 'PKGS'
            ? [['Nama Sekolah', item.school_name || '-']]
            : [['Jenis Kegiatan', item.indicators?.jenis_kegiatan || '-']]),
          ['Lokasi Kegiatan', item.activity_location || '-'],
          ['Desa', item.village || '-'],
          ['Jumlah Diperiksa', item.participants_examined],
          ...(module === 'PKGS'
            ? [['Jumlah Data Diinput', item.data_entered]]
            : []),
          ['Jumlah Rujukan', item.referral_count],
          ['Catatan', item.notes],
          ['Tindak Lanjut', item.follow_up],
          ['Dibuat Oleh (ID)', item.created_by],
          [
            'Dibuat Pada',
            item.created_at
              ? new Date(item.created_at).toLocaleString('id-ID')
              : '-',
          ],
          [
            'Diperbarui Pada',
            item.updated_at
              ? new Date(item.updated_at).toLocaleString('id-ID')
              : '-',
          ],
        ]

        drawTable(
          ['Informasi', 'Nilai'],
          identityRows,
          [55, usableWidth - 55]
        )

        const indicators = getExportIndicators(item)

        const indicatorRows = Object.entries(indicators).map(
          ([key, value], indicatorIndex) => [
            indicatorIndex + 1,
            formatLabel(key),
            value,
          ]
        )

        drawSectionTitle('SELURUH INDIKATOR PEMERIKSAAN')

        drawTable(
          ['No', 'Nama Indikator', 'Nilai'],
          indicatorRows,
          [15, 105, usableWidth - 120]
        )
      })
    })

    // NOMOR HALAMAN
    const totalPages = doc.internal.getNumberOfPages()

    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(120, 120, 120)

      doc.text(
        `SIPERKAS | Halaman ${page} dari ${totalPages}`,
        pageWidth - margin,
        pageHeight - 5,
        { align: 'right' }
      )
    }

    const fileName = `Data-Rekap-SIPERKAS-${new Date().toISOString().slice(0, 10)}.pdf`

    if (Capacitor.isNativePlatform()) {
      try {
        const pdfBuffer = doc.output('arraybuffer')
        const base64Data = arrayBufferToBase64(pdfBuffer)

        const file = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        })

        await Share.share({
          title: 'Export Data Rekap SIPERKAS',
          text: 'File PDF Data Rekap SIPERKAS',
          url: file.uri,
          dialogTitle: 'Simpan atau bagikan file PDF',
        })
      } catch (error) {
        console.error('EXPORT PDF ERROR:', error)
        notify('Gagal mengekspor file PDF.', 'error')
      }

      return
    }

    doc.save(fileName)
  }

  // =========================
  // HAPUS DATA
  // =========================
  async function handleDelete(item) {
    const confirmed = await confirm({
      title: 'Hapus Data Rekap?',
      message: `Yakin ingin menghapus rekap ${item.module} tanggal ${formatDate(item.recap_date)}? Data yang dihapus tidak dapat dikembalikan.`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      variant: 'danger',
    })

    if (!confirmed) return

    try {
      const { error } = await supabase
        .from('recaps')
        .delete()
        .eq('id', item.id)

      if (error) {
        notify('Gagal menghapus data. Silakan coba kembali.', 'error')
        return
      }

      setData((previous) =>
        previous.filter((record) => record.id !== item.id)
      )

      if (selectedData?.id === item.id) {
        setSelectedData(null)
      }

      notify('Data rekap berhasil dihapus.', 'success')
    } catch (error) {
      console.error('KESALAHAN HAPUS DATA:', error)
      notify('Tidak dapat terhubung ke server.', 'error')
    }
  }

  // =========================
  // EDIT DATA
  // =========================
  function handleEdit(item) {
    setSelectedData(null)

    setEditData({
      ...item,
      indicators: getAllIndicators(item),
    })
  }

  function updateEditField(field, value) {
    setEditData((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  function updateEditIndicator(key, value) {
    setEditData((previous) => ({
      ...previous,
      indicators: {
        ...previous.indicators,
        [key]: value,
      },
    }))
  }

  async function handleUpdate() {
    if (!editData.recap_date) {
      notify('Tanggal rekap wajib diisi.', 'warning')
      return
    }

    if (
      editData.module === 'PKGS' &&
      !editData.school_name?.trim()
    ) {
      notify('Nama sekolah wajib diisi.', 'warning')
      return
    }

    if (
      editData.module === 'CKG' &&
      (!editData.activity_location?.trim() || !editData.village)
    ) {
      notify('Lokasi kegiatan dan desa wajib diisi.', 'warning')
      return
    }

    setSavingEdit(true)

    try {
      const updatedIndicators = {
        ...editData.indicators,
      }

      if (editData.module === 'CKG') {
        ckgNumericFields.forEach((field) => {
          const value = updatedIndicators[field]

          updatedIndicators[field] =
            value === '' || value === null || value === undefined
              ? null
              : Number(value)
        })

        updatedIndicators.jenis_kegiatan =
          updatedIndicators.jenis_kegiatan?.trim() || ''

        updatedIndicators.total_hasil_pemeriksaan =
          getTotalHasilPemeriksaan(updatedIndicators)
      }

      const payload = {
        recap_date: editData.recap_date,
        school_name: editData.module === 'PKGS'
          ? editData.school_name
          : null,
        activity_location: editData.activity_location || null,
        village: editData.village || null,
        participants_examined:
          editData.participants_examined === '' ||
          editData.participants_examined === null ||
          editData.participants_examined === undefined
            ? null
            : Number(editData.participants_examined),
        data_entered:
          editData.data_entered === '' ||
          editData.data_entered === null ||
          editData.data_entered === undefined
            ? null
            : Number(editData.data_entered),
        referral_count:
          editData.referral_count === '' ||
          editData.referral_count === null ||
          editData.referral_count === undefined
            ? null
            : Number(editData.referral_count),
        notes: editData.notes || null,
        follow_up: editData.follow_up || null,
        indicators: updatedIndicators,
      }

      const { data: updated, error } = await supabase
        .from('recaps')
        .update(payload)
        .eq('id', editData.id)
        .select()
        .single()

      if (error) {
        console.error('GAGAL MEMPERBARUI DATA:', error)
        notify('Gagal memperbarui data. Silakan coba kembali.', 'error')
        return
      }

      setData((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item
        )
      )

      setEditData(null)
      notify('Data rekap berhasil diperbarui.', 'success')
    } catch (error) {
      console.error('KESALAHAN UPDATE DATA:', error)
      notify('Tidak dapat terhubung ke server.', 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  return (
    <div className="space-y-6">

      {/* JUDUL */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1E3A5F]">
            Data Rekap
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Seluruh data rekap kesehatan PKGS dan CKG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            onClick={handleExportExcel}
            disabled={filteredData.length === 0}
            className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileDown size={17} />
            Excel
          </button>

          <button
            onClick={handleExportPDF}
            disabled={filteredData.length === 0}
            className="flex items-center gap-2 rounded-xl bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#294D78] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileText size={17} />
            PDF
          </button>
        </div>
      </div>

      {/* RINGKASAN */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Data</p>
          <p className="mt-2 text-2xl font-bold text-[#1E3A5F]">
            {loading ? '...' : filteredData.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Rekap PKGS</p>
          <p className="mt-2 text-2xl font-bold text-green-600">
            {loading ? '...' : filteredData.filter(item => item.module === 'PKGS').length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Rekap CKG</p>
          <p className="mt-2 text-2xl font-bold text-teal-600">
            {loading ? '...' : filteredData.filter(item => item.module === 'CKG').length}
          </p>
        </div>
      </div>

      {/* FILTER */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <FileSpreadsheet size={19} className="text-[#1E3A5F]" />
          <h2 className="font-semibold text-slate-800">Filter Data</h2>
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
                <option key={desa} value={desa}>{desa}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative mt-4">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama sekolah, lokasi kegiatan, atau desa..."
            className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm"
          />
        </div>
      </div>

      {/* TABEL DATA */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-800">
            Daftar Seluruh Rekap
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Menampilkan {filteredData.length} data.
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Memuat data dari database...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-red-600">
            Gagal mengambil data: {error}
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <div className="mb-4 rounded-2xl bg-[#E8F1FA] p-4 text-[#1E3A5F]">
              <FileSpreadsheet size={32} />
            </div>
            <h3 className="font-semibold text-slate-700">
              Belum Ada Data Rekap
            </h3>
            <p className="mt-2 max-w-sm text-sm text-slate-500">
              Data PKGS dan CKG yang berhasil disimpan akan muncul di halaman ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">No.</th>
                  <th className="px-5 py-4">Tanggal</th>
                  <th className="px-5 py-4">Jenis</th>
                  <th className="px-5 py-4">Lokasi / Sekolah</th>
                  <th className="px-5 py-4">Desa</th>
                  <th className="px-5 py-4">Diperiksa</th>
                  <th className="px-5 py-4">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredData.map((item, index) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">{index + 1}</td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {formatDate(item.recap_date)}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        item.module === 'PKGS'
                          ? 'bg-green-50 text-green-700'
                          : 'bg-teal-50 text-teal-700'
                      }`}>
                        {item.module}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {item.module === 'PKGS'
                        ? item.school_name || '-'
                        : item.activity_location || '-'}
                    </td>
                    <td className="px-5 py-4">
                      {item.village || '-'}
                    </td>
                    <td className="px-5 py-4">
                      {item.participants_examined ?? '-'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          title="Lihat detail"
                          onClick={() => setSelectedData(item)}
                          className="rounded-lg bg-[#E8F1FA] p-2 text-[#1E3A5F]"
                        >
                          <Eye size={17} />
                        </button>

                        {(profile?.role === 'admin' || item.created_by === user?.id) && (
                          <>
                            <button
                              title="Edit data"
                              onClick={() => handleEdit(item)}
                              className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100"
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              title="Hapus data"
                              onClick={() => handleDelete(item)}
                              className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                            >
                              <Trash2 size={17} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL EDIT */}
      {editData && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-[#1E3A5F]">
                  Edit Rekap {editData.module}
                </h2>
                <p className="text-xs text-slate-500">
                  Ubah data yang diperlukan.
                </p>
              </div>

              <button
                onClick={() => setEditData(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Tanggal Rekap
                </label>
                <input
                  type="date"
                  value={editData.recap_date || ''}
                  onChange={(e) => updateEditField('recap_date', e.target.value)}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm"
                />
              </div>

              {editData.module === 'PKGS' ? (
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Nama Sekolah
                  </label>
                  <input
                    value={editData.school_name || ''}
                    onChange={(e) => updateEditField('school_name', e.target.value)}
                    className="w-full rounded-xl border px-3 py-2.5 text-sm"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Jenis Kegiatan
                    </label>
                    <input
                      value={editData.indicators?.jenis_kegiatan || ''}
                      onChange={(e) =>
                        updateEditIndicator('jenis_kegiatan', e.target.value)
                      }
                      className="w-full rounded-xl border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Lokasi Kegiatan
                    </label>
                    <input
                      value={editData.activity_location || ''}
                      onChange={(e) => updateEditField('activity_location', e.target.value)}
                      className="w-full rounded-xl border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Desa
                    </label>
                    <select
                      value={editData.village || ''}
                      onChange={(e) => updateEditField('village', e.target.value)}
                      className="w-full rounded-xl border px-3 py-2.5 text-sm"
                    >
                      <option value="">Pilih Desa</option>
                      {desaOptions.map((desa) => (
                        <option key={desa} value={desa}>{desa}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {[
                ['participants_examined', 'Jumlah Diperiksa'],
                ...(editData.module === 'PKGS'
                  ? [['data_entered', 'Jumlah Data Diinput']]
                  : []),
                [
                  'referral_count',
                  editData.module === 'CKG'
                    ? 'Total Peserta Dirujuk'
                    : 'Jumlah Rujukan',
                ],
              ].map(([field, label]) => (
                <div key={field}>
                  <label className="mb-1 block text-sm font-medium">
                    {label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editData[field] ?? ''}
                    onChange={(e) => updateEditField(field, e.target.value)}
                    className="w-full rounded-xl border px-3 py-2.5 text-sm"
                  />
                </div>
              ))}

              <div>
                <h3 className="mb-3 font-semibold text-[#1E3A5F]">
                  {editData.module === 'CKG'
                    ? 'Status dan Hasil Pemeriksaan'
                    : 'Indikator Pemeriksaan'}
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Object.entries(getAllIndicators(editData))
                    .filter(([key]) =>
                      key !== 'jenis_kegiatan' &&
                      key !== 'total_hasil_pemeriksaan'
                    )
                    .map(([key, value]) => (
                      <div key={key}>
                        <label className="mb-1 block text-sm font-medium text-slate-600">
                          {formatLabel(key)}
                        </label>

                        <input
                          type="number"
                          min="0"
                          value={value ?? ''}
                          onChange={(e) =>
                            updateEditIndicator(key, e.target.value)
                          }
                          className="w-full rounded-xl border px-3 py-2.5 text-sm"
                        />
                      </div>
                    ))}
                </div>

                {editData.module === 'CKG' && (
                  <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4">
                    <p className="text-sm font-medium text-teal-800">
                      Total Hasil Pemeriksaan
                    </p>
                    <p className="mt-1 text-2xl font-bold text-teal-800">
                      {getTotalHasilPemeriksaan(editData.indicators) === ''
                        ? '—'
                        : getTotalHasilPemeriksaan(
                            editData.indicators
                          ).toLocaleString('id-ID')}
                    </p>
                    <p className="mt-1 text-xs text-teal-700">
                      HT + DM + HT dan DM
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Catatan / Kendala
                </label>
                <textarea
                  value={editData.notes || ''}
                  onChange={(e) => updateEditField('notes', e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Tindak Lanjut
                </label>
                <textarea
                  value={editData.follow_up || ''}
                  onChange={(e) => updateEditField('follow_up', e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t px-5 py-4">
              <button
                onClick={() => setEditData(null)}
                disabled={savingEdit}
                className="rounded-xl border px-5 py-2.5 text-sm font-medium text-slate-600"
              >
                Batal
              </button>

              <button
                onClick={handleUpdate}
                disabled={savingEdit}
                className="rounded-xl bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#294D78] disabled:opacity-50"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL */}
      {selectedData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedData(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-[#1E3A5F]">
                  Detail Rekap {selectedData.module}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Informasi lengkap data rekap
                </p>
              </div>

              <button
                onClick={() => setSelectedData(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Informasi Umum
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <DetailItem
                    label="Jenis Rekap"
                    value={selectedData.module}
                  />
                  <DetailItem
                    label="Tanggal Rekap"
                    value={formatDate(selectedData.recap_date)}
                  />

                  {selectedData.module === 'PKGS' && (
                    <>
                      <DetailItem
                        label="Nama Sekolah"
                        value={selectedData.school_name}
                      />
                      <DetailItem
                        label="Jumlah Data Diinput"
                        value={selectedData.data_entered}
                      />
                    </>
                  )}

                  {selectedData.module === 'CKG' && (
                    <DetailItem
                      label="Jenis Kegiatan"
                      value={selectedData.indicators?.jenis_kegiatan}
                    />
                  )}

                  <DetailItem
                    label="Lokasi Kegiatan"
                    value={selectedData.activity_location}
                  />
                  <DetailItem
                    label="Desa"
                    value={selectedData.village}
                  />
                  <DetailItem
                    label="Jumlah Diperiksa"
                    value={selectedData.participants_examined}
                  />
                  <DetailItem
                    label={selectedData.module === 'CKG'
                      ? 'Total Peserta Dirujuk'
                      : 'Jumlah Rujukan'}
                    value={selectedData.referral_count}
                  />
                </div>
              </section>

              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  {selectedData.module === 'CKG'
                    ? 'Status dan Hasil Pemeriksaan'
                    : 'Indikator Pemeriksaan'}
                </h3>

                {selectedData.indicators &&
                  Object.keys(selectedData.indicators).length > 0 ? (
                  <div className="space-y-3">
                    {Object.entries(getAllIndicators(selectedData)).map(
                      ([key, value]) => (
                        <div
                          key={key}
                          className="rounded-xl border border-slate-200 p-3"
                        >
                          <p className="mb-2 text-sm font-semibold text-[#1E3A5F]">
                            {formatLabel(key)}
                          </p>
                          <div className="text-sm text-slate-700">
                            <IndicatorValue value={value} />
                          </div>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                    Belum ada indikator yang diisi.
                  </p>
                )}
              </section>

              <section>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Catatan dan Tindak Lanjut
                </h3>

                <div className="space-y-3">
                  <DetailItem
                    label="Catatan"
                    value={selectedData.notes}
                  />
                  <DetailItem
                    label="Tindak Lanjut"
                    value={selectedData.follow_up}
                  />
                </div>
              </section>

              <section className="border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-500">
                  Dibuat: {selectedData.created_at
                    ? new Date(selectedData.created_at).toLocaleString('id-ID')
                    : '-'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Terakhir diperbarui: {selectedData.updated_at
                    ? new Date(selectedData.updated_at).toLocaleString('id-ID')
                    : '-'}
                </p>
              </section>
            </div>

            <div className="border-t border-slate-100 px-5 py-4 text-right">
              <button
                onClick={() => setSelectedData(null)}
                className="rounded-xl bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#294D78]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
