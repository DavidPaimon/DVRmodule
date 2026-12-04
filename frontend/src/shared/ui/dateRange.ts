import { isoDate, isoMonth, parseLocal, type DateMode } from '../lib/serverTime'

export interface DateRange {
  from: string
  to: string
}

const DAY = 86_400_000

/** Rango por defecto: hoy. */
export function defaultRange(mode: DateMode = 'date'): DateRange {
  const now = new Date()
  if (mode === 'month') return { from: isoMonth(now), to: isoMonth(now) }
  if (mode === 'datetime') return { from: `${isoDate(now)}T00:00`, to: `${isoDate(now)}T23:59` }
  return { from: isoDate(now), to: isoDate(now) }
}

/** Devuelve el mensaje de error del rango o `undefined` si es válido. */
export function validateRange(value: DateRange, mode: DateMode = 'date', maxDays?: number | null): string | undefined {
  const a = parseLocal(value.from)
  const b = parseLocal(value.to)
  if (!a || !b) return 'Indica la fecha de inicio y la de fin.'
  if (a.getTime() > b.getTime()) return 'La fecha de inicio no puede ser posterior a la de fin.'
  if (maxDays && mode !== 'month') {
    const days = (b.getTime() - a.getTime()) / DAY + (mode === 'date' ? 1 : 0)
    if (days > maxDays + (mode === 'datetime' ? 0.0001 : 0)) return `El rango no puede pasar de ${maxDays} días. Acórtalo e inténtalo de nuevo.`
  }
  return undefined
}
