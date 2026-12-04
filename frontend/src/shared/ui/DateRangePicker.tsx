import { useId } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../lib/cn'
import { isoDate, type DateMode } from '../lib/serverTime'
import { validateRange, type DateRange } from './dateRange'

export interface DateRangePickerProps {
  value: DateRange
  onChange: (value: DateRange) => void
  mode?: DateMode
  /** Máximo de días permitido entre inicio y fin (se avisa al usuario). */
  maxDays?: number | null
  error?: string
  className?: string
}

const DAY = 86_400_000

const PRESETS: Array<{ id: string; label: string; days: number; offset: number }> = [
  { id: 'today', label: 'Hoy', days: 1, offset: 0 },
  { id: 'yesterday', label: 'Ayer', days: 1, offset: 1 },
  { id: 'week', label: 'Últimos 7 días', days: 7, offset: 0 },
]

function presetRange(days: number, offset: number, mode: DateMode): DateRange {
  const end = new Date(Date.now() - offset * DAY)
  const start = new Date(end.getTime() - (days - 1) * DAY)
  return mode === 'datetime'
    ? { from: `${isoDate(start)}T00:00`, to: `${isoDate(end)}T23:59` }
    : { from: isoDate(start), to: isoDate(end) }
}

const INPUT_TYPE = { date: 'date', datetime: 'datetime-local', month: 'month' } as const

export function DateRangePicker({ value, onChange, mode = 'date', maxDays, error, className }: DateRangePickerProps) {
  const id = useId()
  const problem = error ?? validateRange(value, mode, maxDays)
  const fieldClass = cn('min-h-touch w-full rounded border bg-surface px-3 text-base text-fg', problem ? 'border-danger' : 'border-line')
  const presets = PRESETS.filter((p) => !maxDays || p.days <= maxDays)
  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2', className)} aria-describedby={problem ? `${id}-err` : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{mode === 'month' ? 'Mes' : 'Periodo'}</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">{mode === 'month' ? 'Desde el mes' : 'Desde'}</span>
          <input
            type={INPUT_TYPE[mode]}
            value={value.from}
            aria-invalid={problem ? true : undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">{mode === 'month' ? 'Hasta el mes' : 'Hasta'}</span>
          <input
            type={INPUT_TYPE[mode]}
            value={value.to}
            aria-invalid={problem ? true : undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className={fieldClass}
          />
        </label>
      </div>
      {mode !== 'month' && (
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(presetRange(p.days, p.offset, mode))}
              className="min-h-touch rounded border border-line px-3 text-sm hover:bg-subtle"
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {maxDays && !problem && <p className="text-sm text-muted">Puedes consultar hasta {maxDays} días a la vez.</p>}
      {problem && (
        <p id={`${id}-err`} role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{problem}</span>
        </p>
      )}
    </fieldset>
  )
}
