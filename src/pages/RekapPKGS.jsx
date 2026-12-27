import { useState } from 'react'
import { ClipboardList, Save, ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/NotificationProvider'

export const sections = [
  {
    title: 'Status Gizi',
    fields: [
      'Gizi Normal',
      'Gizi Kurang',
      'Gizi Lebih / Gemuk',
      'Obesitas',
      'Sangat Kurang',
    ],
  },
  {
    title: 'Tekanan Darah',
    fields: ['TD Normal', 'HT', 'Pre-HT'],
  },
  {
    title: 'Pemeriksaan Gigi dan Mulut',
    fields: [
      'Tidak Caries',
      'Caries 1 Gigi',
      'Caries 2 Gigi',
      'Caries 3 Gigi',
      'Caries Lebih dari 3 Gigi',
      'Kelainan Gigi dan Mulut',
    ],
  },
  {
    title: 'Pemeriksaan Telinga',
    fields: [
      'Tajam Pendengaran',
      'Gangguan Pendengaran',
      'Tidak Ada Serumen Kanan',
      'Impaksi Serumen Kanan',
      'Tidak Ada Serumen Kiri',
      'Impaksi Serumen Kiri',
    ],
  },
  {
    title: 'Pemeriksaan Mata',
    fields: [
      'Tajam Penglihatan Mata Sehat',
      'Visus Kanan Normal',
      'Visus Kanan Tidak Normal',
      'Visus Kiri Normal',
      'Visus Kiri Tidak Normal',
      'Visus Kanan / Kiri Normal',
      'Indikasi Gangguan Penglihatan',
      'Kacamata',
    ],
  },
  {
    title: 'Pemeriksaan Hemoglobin (Hb)',
    fields: ['Hb Normal', 'Anemia Ringan', 'Anemia Sedang'],
  },
  {
    title: 'Pemeriksaan Gula Darah (GDS)',
    fields: ['Normal', 'Hipo', 'Pre-DM', 'DM'],
  },
]

function NumberField({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </span>
      <input
        type="number"
        min="0"
        step="1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Kosongkan jika tidak diperiksa"
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/10"
      />
    </label>
  )
}

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-5 border-b border-slate-100 pb-3 font-bold text-slate-800">
        {title}
      </h3>
      {children}
    </section>
  )
}

export default function RekapPKGS() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useNotification()
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    tanggal: '',
    sekolah: '',
    sasaranL: '',
    sasaranP: '',
    diperiksaL: '',
    diperiksaP: '',
    dirujuk: '',
    dataDiinput: '',
  })

  const [indicators, setIndicators] = useState({})

  function updateForm(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function updateIndicator(name, value) {
    setIndicators((prev) => ({ ...prev, [name]: value }))
  }

  function total(a, b) {
    if (a === '' && b === '') return '—'
    return (Number(a || 0) + Number(b || 0)).toLocaleString('id-ID')
  }


  async function handleSave() {
    if (!form.tanggal || !form.sekolah.trim()) {
      notify('Tanggal dan nama sekolah wajib diisi.', 'warning')
      return
    }

    setSaving(true)

    try {
      const payload = {
        module: 'PKGS',
        recap_date: form.tanggal,
        school_name: form.sekolah,
        participants_examined:
          form.diperiksaL === '' && form.diperiksaP === ''
            ? null
            : Number(form.diperiksaL || 0) + Number(form.diperiksaP || 0),
        data_entered: form.dataDiinput === '' ? null : Number(form.dataDiinput),
        referral_count: form.dirujuk === '' ? null : Number(form.dirujuk),
        indicators: {
          sasaran_laki_laki: form.sasaranL,
          sasaran_perempuan: form.sasaranP,
          diperiksa_laki_laki: form.diperiksaL,
          diperiksa_perempuan: form.diperiksaP,
          ...indicators,
        },
        created_by: user.id,
      }

      const { error } = await supabase.from('recaps').insert(payload)

      if (error) {
        console.error('GAGAL MENYIMPAN PKGS:', error)
        notify('Rekap PKGS gagal disimpan. Silakan coba kembali.', 'error')
        return
      }

      notify('Rekap PKGS berhasil disimpan.', 'success')

      setTimeout(() => {
        navigate('/data-rekap')
      }, 700)

    } catch (error) {
      console.error('KESALAHAN SIMPAN PKGS:', error)
      notify('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardList className="text-[#1E3A5F]" size={24} />
            <h2 className="text-xl font-bold text-slate-800">
              Input Rekap PKGS
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Formulir rekap pemeriksaan kesehatan sekolah
          </p>
        </div>

        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Kembali
        </button>
      </div>

      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        Semua indikator pemeriksaan bersifat opsional. Kosong berarti tidak
        diisi atau tidak diperiksa, sedangkan angka 0 berarti diperiksa
        tetapi tidak ditemukan kasus.
      </div>

      <Section title="A. Identitas Kegiatan">
        <div className="grid gap-5 md:grid-cols-2">
          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Tanggal Kegiatan *
            </span>
            <input
              type="date"
              value={form.tanggal}
              onChange={(e) => updateForm('tanggal', e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Nama Sekolah *
            </span>
            <input
              type="text"
              value={form.sekolah}
              onChange={(e) => updateForm('sekolah', e.target.value)}
              placeholder="Masukkan nama sekolah"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1E3A5F]"
            />
          </label>
        </div>
      </Section>

      <Section title="B. Jumlah Peserta Sasaran">
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField
            label="Laki-laki"
            value={form.sasaranL}
            onChange={(v) => updateForm('sasaranL', v)}
          />
          <NumberField
            label="Perempuan"
            value={form.sasaranP}
            onChange={(v) => updateForm('sasaranP', v)}
          />
          <div className="rounded-xl bg-[#E8F1FA] p-4">
            <p className="text-sm font-medium text-[#1E3A5F]">
              Total Sasaran
            </p>
            <p className="mt-2 text-2xl font-bold text-[#1E3A5F]">
              {total(form.sasaranL, form.sasaranP)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Dihitung otomatis</p>
          </div>
        </div>
      </Section>

      <Section title="C. Jumlah Peserta Diperiksa">
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField
            label="Laki-laki"
            value={form.diperiksaL}
            onChange={(v) => updateForm('diperiksaL', v)}
          />
          <NumberField
            label="Perempuan"
            value={form.diperiksaP}
            onChange={(v) => updateForm('diperiksaP', v)}
          />
          <div className="rounded-xl bg-green-50 p-4">
            <p className="text-sm font-medium text-green-700">
              Total Diperiksa
            </p>
            <p className="mt-2 text-2xl font-bold text-green-700">
              {total(form.diperiksaL, form.diperiksaP)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Dihitung otomatis</p>
          </div>
        </div>
      </Section>

      {sections.map((section, index) => (
        <Section key={section.title} title={`${String.fromCharCode(68 + index)}. ${section.title}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {section.fields.map((field) => (
              <NumberField
                key={field}
                label={field}
                value={indicators[field] ?? ''}
                onChange={(v) => updateIndicator(field, v)}
              />
            ))}
          </div>
        </Section>
      ))}

      <Section title="K. Rujukan dan Data">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="Total yang Dirujuk"
            value={form.dirujuk}
            onChange={(v) => updateForm('dirujuk', v)}
          />
          <NumberField
            label="Data yang Sudah Diinput"
            value={form.dataDiinput}
            onChange={(v) => updateForm('dataDiinput', v)}
          />
        </div>
      </Section>

      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-slate-800">Simpan Rekap PKGS</p>
          <p className="mt-1 text-xs text-slate-500">
            Penyimpanan akan diaktifkan setelah database Supabase terhubung.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#294D78] disabled:opacity-50"
        >
          <Save size={18} />
          {saving ? 'Menyimpan...' : 'Simpan Rekap'}
        </button>
      </div>
    </div>
  )
}
