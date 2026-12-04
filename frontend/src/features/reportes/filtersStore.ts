import { isoDate, isoDateTime, isoMonth, type DateMode } from '../../shared/lib/serverTime'
import type { DateRange } from '../../shared/ui/dateRange'

/** Lo único que se recuerda por pantalla: vista, selección y duración del rango (nada de datos personales). */
export interface SavedFilters {
  view?: string
  companyId?: string
  ids?: number[]
  span?: number
}

const key = (name: string) => `dvr.report.${name}`

export function loadFilters(name: string): SavedFilters {
  try {
    const raw = localStorage.getItem(key(name))
    if (!raw) return {}
    const o = JSON.parse(raw) as SavedFilters
    return {
      view: typeof o.view === 'string' ? o.view : undefined,
      companyId: typeof o.companyId === 'string' ? o.companyId : undefined,
      ids: Array.isArray(o.ids) ? o.ids.filter((n) => Number.isInteger(n)).slice(0, 500) : undefined,
      span: typeof o.span === 'number' && o.span > 0 && o.span < 400 ? o.span : undefined,
    }
  } catch {
    return {}
  }
}

export function saveFilters(name: string, f: SavedFilters): void {
  try {
    localStorage.setItem(key(name), JSON.stringify(f))
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
}

/** Rango que termina hoy y dura `span` días (por defecto, solo hoy). */
export function rangeFor(mode: DateMode | 'none', span = 1): DateRange {
  const now = new Date()
  if (mode === 'month' ) return { from: isoMonth(now), to: isoMonth(now) }
  const start = new Date(now.getTime() - (span - 1) * 86_400_000)
  if (mode === 'datetime') return { from: `${isoDate(start)}T00:00`, to: `${isoDate(now)}T23:59` }
  return { from: isoDate(start), to: isoDate(now) }
}

export function spanOf(range: DateRange, mode: DateMode | 'none'): number | undefined {
  if (mode === 'month' || mode === 'none') return undefined
  const a = new Date(range.from.slice(0, 10)).getTime()
  const b = new Date(range.to.slice(0, 10)).getTime()
  const days = Math.round((b - a) / 86_400_000) + 1
  return days > 0 && days < 400 ? days : undefined
}

export { isoDateTime }
