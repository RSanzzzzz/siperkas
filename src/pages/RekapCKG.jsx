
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

// Tetap diekspor agar import lama dari halaman lain tidak error.
export const sections = []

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
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Kosongkan jika tidak ada data"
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

    sasaran: '',
    pesertaDiperiksa: '',

    sudahDidaftarkan: '',
    sudahDiinputSebelumnya: '',
    diinputFaskesLain: '',
    tidakValid: '',

    ht: '',
    dm: '',
    htDm: '',
    dirujuk: '',

    catatan: '',
    tindakLanjut: '',
  })

  function updateForm(name, value) {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const hasHasilPemeriksaan =
    form.ht !== '' ||
    form.dm !== '' ||
    form.htDm !== ''

  const totalHasilPemeriksaan = hasHasilPemeriksaan
    ? Number(form.ht || 0) +
      Number(form.dm || 0) +
      Number(form.htDm || 0)
    : null

  async function handleSave() {
    if (!form.tanggal || !form.lokasi.trim() || !form.desa) {
      notify(
        'Tanggal, lokasi kegiatan, dan desa wajib diisi.',
        'warning'
      )
      return
    }

    setSaving(true)

    try {
      const toNumberOrNull = (value) =>
        value === '' ? null : Number(value)

      const payload = {
        module: 'CKG',
        recap_date: form.tanggal,
        activity_location: form.lokasi.trim(),
        village: form.desa,

        participants_examined: toNumberOrNull(
          form.pesertaDiperiksa
        ),

        data_entered: null,

        referral_count: toNumberOrNull(form.dirujuk),

        // Catatan dan tindak lanjut.
        notes: form.catatan.trim() || null,
        follow_up: form.tindakLanjut.trim() || null,

        indicators: {
          jenis_kegiatan: form.jenisKegiatan || '',

          sasaran: toNumberOrNull(form.sasaran),

          sudah_didaftarkan: toNumberOrNull(
            form.sudahDidaftarkan
          ),

          sudah_diinput_sebelumnya: toNumberOrNull(
            form.sudahDiinputSebelumnya
          ),

          diinput_faskes_lain: toNumberOrNull(
            form.diinputFaskesLain
          ),

          tidak_valid: toNumberOrNull(form.tidakValid),

          ht: toNumberOrNull(form.ht),
          dm: toNumberOrNull(form.dm),
          ht_dm: toNumberOrNull(form.htDm),

          total_hasil_pemeriksaan: totalHasilPemeriksaan,
        },

        created_by: user.id,
      }

      const { error } = await supabase
        .from('recaps')
        .insert(payload)

      if (error) {
        console.error('GAGAL MENYIMPAN CKG:', error)
        notify(
          'Rekap CKG gagal disimpan. Silakan coba kembali.',
          'error'
        )
        return
      }

      notify('Rekap CKG berhasil disimpan.', 'success')

      setTimeout(() => {
        navigate('/data-rekap')
      }, 700)
    } catch (error) {
      console.error('KESALAHAN SIMPAN CKG:', error)
      notify(
        'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
        'error'
      )
    } finally {
      setSaving(false)
    }
  }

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
        Semua angka bersifat opsional. Kosong berarti data belum
        diisi atau tidak tersedia. Angka 0 berarti data tersedia
        dan hasilnya memang nol.
      </div>

      {/* A. Identitas */}
      <Section title="A. Identitas Kegiatan">
        <div className="grid gap-5 md:grid-cols-2">

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Tanggal Kegiatan *
            </span>
            <input
              type="date"
              value={form.tanggal}
              onChange={(e) =>
                updateForm('tanggal', e.target.value)
              }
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
              onChange={(e) =>
                updateForm('jenisKegiatan', e.target.value)
              }
              placeholder="Contoh: CKG masyarakat, SPPG"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Lokasi Kegiatan *
            </span>
            <input
              type="text"
              value={form.lokasi}
              onChange={(e) =>
                updateForm('lokasi', e.target.value)
              }
              placeholder="Contoh: Balai Desa, Sekolah, SPPG"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Desa *
            </span>
            <select
              value={form.desa}
              onChange={(e) =>
                updateForm('desa', e.target.value)
              }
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

      {/* B. Capaian */}
      <Section title="B. Capaian Kegiatan">
        <div className="grid gap-4 sm:grid-cols-2">

          <NumberField
            label="Jumlah Sasaran"
            value={form.sasaran}
            onChange={(v) => updateForm('sasaran', v)}
          />

          <NumberField
            label="Jumlah yang Diperiksa"
            value={form.pesertaDiperiksa}
            onChange={(v) =>
              updateForm('pesertaDiperiksa', v)
            }
          />

        </div>
      </Section>

      {/* C. Status pendaftaran */}
      <Section title="C. Status Pendaftaran dan Penginputan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          <NumberField
            label="Sudah Didaftarkan"
            value={form.sudahDidaftarkan}
            onChange={(v) =>
              updateForm('sudahDidaftarkan', v)
            }
          />

          <NumberField
            label="Sudah Diinput Sebelumnya"
            value={form.sudahDiinputSebelumnya}
            onChange={(v) =>
              updateForm('sudahDiinputSebelumnya', v)
            }
          />

          <NumberField
            label="Diinput di Faskes Lain"
            value={form.diinputFaskesLain}
            onChange={(v) =>
              updateForm('diinputFaskesLain', v)
            }
          />

          <NumberField
            label="Tidak Valid"
            value={form.tidakValid}
            onChange={(v) =>
              updateForm('tidakValid', v)
            }
          />

        </div>
      </Section>

      {/* D. Hasil pemeriksaan */}
      <Section title="D. Hasil Pemeriksaan HT dan DM">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            label="Hipertensi (HT)"
            value={form.ht}
            onChange={(v) => updateForm('ht', v)}
          />

          <NumberField
            label="Diabetes Melitus (DM)"
            value={form.dm}
            onChange={(v) => updateForm('dm', v)}
          />

          <NumberField
            label="HT dan DM"
            value={form.htDm}
            onChange={(v) => updateForm('htDm', v)}
          />

          <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
            <p className="text-sm font-medium text-teal-800">
              Total Hasil Pemeriksaan
            </p>

            <p className="mt-2 text-2xl font-bold text-teal-800">
              {totalHasilPemeriksaan === null
                ? '—'
                : totalHasilPemeriksaan.toLocaleString('id-ID')}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              HT + DM + HT dan DM
            </p>
          </div>
        </div>
      </Section>

      {/* Rujukan */}
      <Section title="E. Rujukan Peserta">
        <div className="max-w-sm">
          <NumberField
            label="Total Peserta Dirujuk"
            value={form.dirujuk}
            onChange={(v) => updateForm('dirujuk', v)}
          />
        </div>
      </Section>

      {/* E. Catatan dan tindak lanjut */}
      <Section title="F. Catatan dan Tindak Lanjut">
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Catatan
            </span>
            <textarea
              rows={4}
              value={form.catatan}
              onChange={(e) =>
                updateForm('catatan', e.target.value)
              }
              placeholder="Tuliskan catatan atau kendala selama kegiatan (opsional)"
              className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Tindak Lanjut
            </span>
            <textarea
              rows={4}
              value={form.tindakLanjut}
              onChange={(e) =>
                updateForm('tindakLanjut', e.target.value)
              }
              placeholder="Tuliskan tindak lanjut yang diperlukan (opsional)"
              className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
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
            Pastikan data kegiatan sudah sesuai sebelum disimpan.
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
