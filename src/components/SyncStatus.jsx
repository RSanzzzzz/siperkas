
import { CheckCircle2, Clock, AlertTriangle, RefreshCw } from 'lucide-react'

const statusConfig = {
  synced: {
    label: 'Tersinkronisasi',
    description: 'Data berhasil disalin ke Google Sheets.',
    icon: CheckCircle2,
    color: 'text-green-700',
    bg: 'bg-green-50',
    dot: 'bg-green-500',
  },
  pending: {
    label: 'Menunggu Sinkronisasi',
    description: 'Data sedang menunggu proses sinkronisasi.',
    icon: Clock,
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    dot: 'bg-amber-500',
  },
  failed: {
    label: 'Gagal Sinkronisasi',
    description: 'Data belum berhasil disalin ke Google Sheets.',
    icon: AlertTriangle,
    color: 'text-red-700',
    bg: 'bg-red-50',
    dot: 'bg-red-500',
  },
}

export default function SyncStatus({ status = 'pending' }) {
  const config = statusConfig[status] || statusConfig.pending
  const Icon = config.icon

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${config.bg} ${config.color}`}>
          <Icon size={22} />
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800">
            Google Sheets
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {config.description}
          </p>
        </div>
      </div>

      <div className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 ${config.bg}`}>
        <span className={`h-2 w-2 rounded-full ${config.dot}`} />
        <span className={`text-xs font-semibold ${config.color}`}>
          {config.label}
        </span>
      </div>
    </div>
  )
}
