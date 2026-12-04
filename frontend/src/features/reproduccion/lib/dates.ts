/**
 * Único helper de fechas de Reproducción. El CMS trabaja en hora del servidor ('yyyy-MM-dd HH:mm:ss', sin zona);
 * la interfaz muestra hora local del navegador con formato dd/mm/aaaa hh:mm.
 * Mientras no se conozca el huso del servidor (hueco del análisis 17) se asume que coincide con el navegador;
 * `setServerUtcOffset(minutosAlEsteDeUTC)` lo corrige en un solo lugar.
 */
let serverOffsetMin: number | null = null

export function setServerUtcOffset(minutes: number | null): void {
  serverOffsetMin = minutes
}
export function getServerUtcOffset(): number | null {
  return serverOffsetMin
}

const p2 = (n: number) => String(n).padStart(2, '0')

/** Texto del servidor ('yyyy-MM-dd HH:mm:ss', con '/' o 'T' tolerados) o epoch (s/ms) -> instante real. */
export function parseServerDate(value: string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    return new Date(value < 1e11 ? value * 1000 : value)
  }
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(value.trim())
  if (!m) return null
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4] ?? '0', m[5] ?? '0', m[6] ?? '0'].map(Number)
  const date =
    serverOffsetMin === null
      ? new Date(y!, mo! - 1, d!, h!, mi!, s!)
      : new Date(Date.UTC(y!, mo! - 1, d!, h!, mi!, s!) - serverOffsetMin * 60000)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Instante real -> texto en hora del servidor ('yyyy-MM-dd HH:mm:ss'). */
export function toServerString(date: Date): string {
  const w = serverOffsetMin === null ? date : new Date(date.getTime() + serverOffsetMin * 60000)
  const get = serverOffsetMin === null
    ? [w.getFullYear(), w.getMonth() + 1, w.getDate(), w.getHours(), w.getMinutes(), w.getSeconds()]
    : [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes(), w.getUTCSeconds()]
  return `${get[0]}-${p2(get[1]!)}-${p2(get[2]!)} ${p2(get[3]!)}:${p2(get[4]!)}:${p2(get[5]!)}`
}

/** dd/mm/aaaa hh:mm en hora local; '-' si no hay fecha. */
export function formatLocal(date: Date | null | undefined, withSeconds = false): string {
  if (!date || Number.isNaN(date.getTime())) return '-'
  const base = `${p2(date.getDate())}/${p2(date.getMonth() + 1)}/${date.getFullYear()} ${p2(date.getHours())}:${p2(date.getMinutes())}`
  return withSeconds ? `${base}:${p2(date.getSeconds())}` : base
}

/** Atajo: texto del servidor -> dd/mm/aaaa hh:mm local. */
export function formatServer(value: string | number | null | undefined, withSeconds = false): string {
  return formatLocal(parseServerDate(value), withSeconds)
}

/** Valor para <input type="datetime-local"> (hora local). */
export function toInputValue(date: Date): string {
  return `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}T${p2(date.getHours())}:${p2(date.getMinutes())}`
}
export function fromInputValue(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0)
  return Number.isNaN(d.getTime()) ? null : d
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0)
}
export function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59)
}
export const addDays = (date: Date, n: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, date.getHours(), date.getMinutes(), date.getSeconds())

export type QuickRange = 'hour1' | 'hour3' | 'today' | 'yesterday' | 'days2' | 'days7'
export const QUICK_RANGES: Array<{ id: QuickRange; label: string }> = [
  { id: 'hour1', label: 'Última hora' },
  { id: 'hour3', label: 'Últimas 3 horas' },
  { id: 'today', label: 'Hoy' },
  { id: 'yesterday', label: 'Ayer' },
  { id: 'days2', label: 'Últimos 2 días' },
  { id: 'days7', label: 'Últimos 7 días' },
]

export function quickRange(id: QuickRange, now = new Date()): { begin: Date; end: Date } {
  switch (id) {
    case 'hour1': return { begin: new Date(now.getTime() - 3600_000), end: now }
    case 'hour3': return { begin: new Date(now.getTime() - 3 * 3600_000), end: now }
    case 'today': return { begin: startOfDay(now), end: now }
    case 'yesterday': return { begin: startOfDay(addDays(now, -1)), end: endOfDay(addDays(now, -1)) }
    case 'days2': return { begin: startOfDay(addDays(now, -2)), end: endOfDay(addDays(now, -1)) }
    case 'days7': return { begin: startOfDay(addDays(now, -7)), end: endOfDay(addDays(now, -1)) }
  }
}

/** Año de 2 dígitos, mes y día en hora del servidor (parámetros `year/mon/day` de las grabaciones). */
export function serverYmd(date: Date): { year: number; mon: number; day: number; secOfDay: number } {
  const s = toServerString(date)
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  const [h, mi, se] = s.slice(11).split(':').map(Number)
  return { year: y! - 2000, mon: m!, day: d!, secOfDay: h! * 3600 + mi! * 60 + se! }
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined || !Number.isFinite(totalSeconds)) return '-'
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return h > 0 ? `${h} h ${p2(m)} min` : m > 0 ? `${m} min ${p2(r)} s` : `${r} s`
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`
}
