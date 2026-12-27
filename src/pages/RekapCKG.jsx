import { useState } from 'react'
import { HeartPulse, ArrowLeft, Save } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../services/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/NotificationProvider'

const desaOptions = [
  'Desa Singaparna',
  'Desa Sukamulya',
  'Desa Cintaraja',
  'Desa Cikunir',
  'Desa Cikadongdong',
  'Luar Wilayah',
]

export const sections = [
  {
    title: 'Antropometri dan Status Gizi',
    fields: [
      'Gizi Normal',
      'Gizi Kurang',
      'Gizi Lebih / Gemuk',
      'Obesitas',
    ],
  },
  {
    title: 'Tekanan Darah dan Penyakit Metabolik',
    fields: [
      'Tekanan Darah Normal',
      'Pre-Hipertensi (Pre-HT)',
      'Hipertensi (HT)',
      'Diabetes Melitus (DM)',
      'Pre-Diabetes (Pre-DM)',
      'HT dan DM',
      'Kolesterol Tinggi / Dislipidemia',
      'Asam Urat Tinggi',
      'Gula Darah Normal',
      'Gula Darah Rendah (Hipo)',
    ],
  },
  {
    title: 'Pemeriksaan PUMA',
    fields: [
      'Jumlah Perokok',
      'Lama Merokok',
      'Jumlah Batang Rokok per Hari',
      'Sesak atau Mudah Lelah Saat Berjalan',
      'Batuk Bukan karena Flu atau Pilek',
    ],
  },
  {
    title: 'Pemeriksaan SKILAS',
    fields: [
      'Jumlah Diperiksa SKILAS',
      'Jumlah Hasil Skrining Normal',
      'Jumlah Hasil Skrining Tidak Normal',
      'Jumlah yang Memerlukan Tindak Lanjut',
    ],
  },
  {
    title: 'Pemeriksaan Telinga',
    fields: [
      'Gangguan Telinga',
      'Infeksi Telinga',
      'Serumen',
      'Impaksi Serumen',
      'Gangguan Pendengaran',
      'Pendengaran Normal',
    ],
  },
  {
    title: 'Pemeriksaan Mata',
    fields: [
      'Gangguan Penglihatan',
      'Visus Mata Tidak Normal',
      'Visus Mata Normal',
      'Katarak',
      'Indikasi Katarak',
      'Menggunakan Kacamata',
    ],
  },
  {
    title: 'Pemeriksaan Gigi dan Mulut',
    fields: [
      'Karies Gigi',
      'Tidak Karies',
      'Gigi Hilang',
      'Gigi Goyang',
      'Penyakit Periodontal',
      'Kelainan Gigi dan Mulut',
    ],
  },
  {
    title: 'Skrining TBC',
    fields: [
      'Batuk Kurang dari 2 Minggu',
      'Batuk 2 Minggu atau Lebih',
      'Tidak Mengalami Batuk',
      'Penurunan Berat Badan',
      'Demam Hilang Timbul',
      'Berkeringat Tanpa Aktivitas',
    ],
  },
  {
    title: 'Penyakit Tropis dan Infeksi Kulit',
    fields: [
      'Kusta',
      'Frambusia',
      'Skabies',
    ],
  },
  {
    title: 'Jantung dan Kardiovaskular',
    fields: [
      'Pemeriksaan Jantung / EKG',
      'Gangguan Jantung',
      'Risiko Penyakit Kardiovaskular',
      'Hipertensi dengan Gangguan Jantung',
    ],
  },
  {
    title: 'Kesehatan Reproduksi dan Skrining Lain',
    fields: [
      'Skrining Kanker Serviks',
      'Pemeriksaan IVA',
      'SADANIS',
      'Temuan Benjolan Payudara',
      'Skrining NAPZA',
      'Status Imunisasi TT',
      'Skrining HIV',
      'Skrining Sifilis',
    ],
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
        step="any"
        value={value ?? ''}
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

export default function RekapCKG() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useNotification()
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    tanggal: '',
    lokasi: '',
    desa: '',
    jenisKegiatan: '',
    pesertaDiperiksa: '',
    dataDiinput: '',
    kendala: '',
    tindakLanjut: '',
    dirujuk: '',
  })

  const [indicators, setIndicators] = useState({})

  function updateForm(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function updateIndicator(name, value) {
    setIndicators((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSave() {
    if (!form.tanggal || !form.lokasi.trim() || !form.desa) {
      notify('Tanggal, lokasi kegiatan, dan desa wajib diisi.', 'warning')
      return
    }
  
    setSaving(true)
  
    try {
      const payload = {
        module: 'CKG',
        recap_date: form.tanggal,
        activity_location: form.lokasi,
        village: form.desa,
        participants_examined:
          form.pesertaDiperiksa === ''
            ? null
            : Number(form.pesertaDiperiksa),
        data_entered:
          form.dataDiinput === ''
            ? null
            : Number(form.dataDiinput),
        referral_count:
          form.dirujuk === ''
            ? null
            : Number(form.dirujuk),
        notes: form.kendala || null,
        follow_up: form.tindakLanjut || null,
        indicators: {
          jenis_kegiatan: form.jenisKegiatan,
          ...indicators,
        },
        created_by: user.id,
      }
  
      const { error } = await supabase
        .from('recaps')
        .insert(payload)
  
      if (error) {
        console.error('GAGAL MENYIMPAN CKG:', error)
        notify('Rekap CKG gagal disimpan. Silakan coba kembali.', 'error')
        return
      }
  
      notify('Rekap CKG berhasil disimpan.', 'success')
  
      setTimeout(() => {
        navigate('/data-rekap')
      }, 700)
  
    } catch (error) {
      console.error('KESALAHAN SIMPAN CKG:', error)
      notify('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const kesenjangan =
    form.pesertaDiperiksa !== '' && form.dataDiinput !== ''
      ? Number(form.pesertaDiperiksa) - Number(form.dataDiinput)
      : null

  const persentase =
    kesenjangan !== null && Number(form.pesertaDiperiksa) > 0
      ? ((kesenjangan / Number(form.pesertaDiperiksa)) * 100).toFixed(2)
      : null

  return (
    <div className="mx-auto max-w-6xl space-y-6">

      {/* Judul */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <HeartPulse className="text-[#0F766E]" size={25} />
            <h2 className="text-xl font-bold text-slate-800">
              Input Rekap CKG
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Formulir rekap Cek Kesehatan Gratis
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

      {/* Informasi */}
      <div className="rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-800">
        Semua indikator pemeriksaan bersifat opsional. Kosong berarti
        tidak diisi atau tidak diperiksa. Angka 0 berarti sudah diperiksa
        tetapi tidak ditemukan kasus.
      </div>

      {/* Identitas */}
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
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Jenis Kegiatan
            </span>
            <input
              type="text"
              value={form.jenisKegiatan}
              onChange={(e) => updateForm('jenisKegiatan', e.target.value)}
              placeholder="Contoh: CKG masyarakat, SPPG"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Lokasi Kegiatan
            </span>
            <input
              type="text"
              value={form.lokasi}
              onChange={(e) => updateForm('lokasi', e.target.value)}
              placeholder="Contoh: Balai Desa, Sekolah, SPPG"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Desa
            </span>
            <select
              value={form.desa}
              onChange={(e) => updateForm('desa', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            >
              <option value="">Pilih desa</option>
              {desaOptions.map((desa) => (
                <option key={desa} value={desa}>
                  {desa}
                </option>
              ))}
            </select>
          </label>

        </div>
      </Section>

      {/* Capaian */}
      <Section title="B. Capaian Kegiatan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField
            label="Jumlah Peserta Diperiksa"
            value={form.pesertaDiperiksa}
            onChange={(v) => updateForm('pesertaDiperiksa', v)}
          />

          <NumberField
            label="Jumlah Data Diinput ke Aplikasi"
            value={form.dataDiinput}
            onChange={(v) => updateForm('dataDiinput', v)}
          />

          <div className="rounded-xl bg-teal-50 p-4">
            <p className="text-sm font-medium text-teal-800">
              Kesenjangan Data
            </p>
            <p className="mt-2 text-2xl font-bold text-teal-800">
              {kesenjangan === null
                ? '—'
                : kesenjangan.toLocaleString('id-ID')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dihitung otomatis
            </p>
          </div>

          <div className="rounded-xl bg-[#E8F1FA] p-4">
            <p className="text-sm font-medium text-[#1E3A5F]">
              Persentase Kesenjangan
            </p>
            <p className="mt-2 text-2xl font-bold text-[#1E3A5F]">
              {persentase === null ? '—' : `${persentase}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dihitung otomatis
            </p>
          </div>

          <NumberField
            label="Total Peserta Dirujuk"
            value={form.dirujuk}
            onChange={(v) => updateForm('dirujuk', v)}
          />
        </div>
      </Section>

      {/* Indikator */}
      {sections.map((section, index) => (
        <Section
          key={section.title}
          title={`${String.fromCharCode(67 + index)}. ${section.title}`}
        >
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

      {/* Kendala */}
      <Section title="N. Kendala dan Tindak Lanjut">
        <div className="grid gap-5 md:grid-cols-2">
          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Kendala Kegiatan / Penginputan
            </span>
            <textarea
              rows={4}
              value={form.kendala}
              onChange={(e) => updateForm('kendala', e.target.value)}
              placeholder="Tuliskan kendala jika ada..."
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Rencana Tindak Lanjut
            </span>
            <textarea
              rows={4}
              value={form.tindakLanjut}
              onChange={(e) => updateForm('tindakLanjut', e.target.value)}
              placeholder="Tuliskan rencana tindak lanjut jika ada..."
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>
        </div>
      </Section>

      {/* Simpan */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-slate-800">
            Simpan Rekap CKG
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Penyimpanan diaktifkan setelah database Supabase terhubung.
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
