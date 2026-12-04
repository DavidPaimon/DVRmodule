import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { IconButton } from '../../../shared/ui/IconButton'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export interface MonthCalendarProps {
  /** Mes visible (cualquier día del mes). */
  month: Date
  onMonthChange: (month: Date) => void
  selected?: Date | null
  onPick: (date: Date) => void
  /** Días (1-31) con datos del mes visible. */
  marks?: Set<number>
  km?: Map<number, number | null>
  loading?: boolean
  maxDate?: Date
}

/** Calendario mensual; los días con datos llevan un punto y el texto «con datos» para lectores de pantalla. */
export function MonthCalendar({ month, onMonthChange, selected, onPick, marks, km, loading, maxDate = new Date() }: MonthCalendarProps) {
  const y = month.getFullYear()
  const m = month.getMonth()
  const first = (new Date(y, m, 1).getDay() + 6) % 7
  const days = new Date(y, m + 1, 0).getDate()
  const cells: Array<number | null> = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const atMax = y === maxDate.getFullYear() && m >= maxDate.getMonth()
  return (
    <div aria-busy={loading || undefined}>
      <div className="mb-1 flex items-center justify-between">
        <IconButton label="Mes anterior" icon={<ChevronLeft className="h-5 w-5" />} onClick={() => onMonthChange(new Date(y, m - 1, 1))} />
        <span className="text-sm font-medium capitalize" aria-live="polite">{MONTHS[m]} {y}</span>
        <IconButton label="Mes siguiente" icon={<ChevronRight className="h-5 w-5" />} disabled={atMax} onClick={() => onMonthChange(new Date(y, m + 1, 1))} />
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-xs text-muted">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((d, i) => {
          if (d === null) return <span key={`e${i}`} />
          const date = new Date(y, m, d)
          const future = date.getTime() > maxDate.getTime()
          const has = marks?.has(d) ?? false
          const isSel = !!selected && selected.getFullYear() === y && selected.getMonth() === m && selected.getDate() === d
          const k = km?.get(d)
          return (
            <button
              key={d}
              type="button"
              disabled={future}
              onClick={() => onPick(date)}
              aria-pressed={isSel}
              aria-label={`${d} de ${MONTHS[m]}${has ? ', con datos' : ''}${k ? `, ${k.toFixed(1)} km` : ''}`}
              className={cn('relative flex min-h-11 flex-col items-center justify-center rounded text-sm disabled:opacity-40', isSel ? 'bg-accent text-accent-fg' : 'hover:bg-subtle')}
            >
              <span>{d}</span>
              {has && <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', isSel ? 'bg-accent-fg' : 'bg-accent')} />}
            </button>
          )
        })}
      </div>
      <p className="mt-1 text-xs text-muted">Un punto marca los días con datos.</p>
    </div>
  )
}

/** Mes visible controlado a partir de una fecha inicial. */
export function useMonth(initial: Date): [Date, (d: Date) => void] {
  return useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1))
}
