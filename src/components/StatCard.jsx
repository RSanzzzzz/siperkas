
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color = 'navy',
  trend,
}) {
  const colors = {
    navy: {
      bg: 'bg-[#E8F1FA]',
      text: 'text-[#1E3A5F]',
    },
    green: {
      bg: 'bg-green-50',
      text: 'text-green-600',
    },
    red: {
      bg: 'bg-red-50',
      text: 'text-red-500',
    },
    teal: {
      bg: 'bg-teal-50',
      text: 'text-teal-700',
    },
  }

  const selectedColor = colors[color] || colors.navy

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <h3 className="mt-3 text-3xl font-bold tracking-tight text-slate-800">
            {value ?? 0}
          </h3>
        </div>

        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${selectedColor.bg} ${selectedColor.text}`}>
          {Icon && <Icon size={23} />}
        </div>
      </div>

      <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
        {description}
      </p>
    </div>
  )
}
