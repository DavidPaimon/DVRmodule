/** Único punto de conversión de fechas del CMS (hora del servidor) a hora local del navegador. */

const pad = (n: number) => String(n).padStart(2, '0')

export function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return new Date(value)
  if (typeof value === 'string' && value.trim()) {
    const s = value.trim()
    if (/^\d{10,13}$/.test(s)) return new Date(s.length === 10 ? Number(s) * 1000 : Number(s))
    const d = new Date(s.replace(' ', 'T'))
    return Number.isNaN(d.getTime()) ? undefined : d
  }
  return undefined
}

/** `dd/mm/aaaa hh:mm`; sin dato → «—». */
export function formatDateTime(value: unknown): string {
  const d = toDate(value)
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'
}

export function formatDate(value: unknown): string {
  const d = toDate(value)
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '—'
}

/** `yyyy-MM-dd HH:mm:ss`, formato que espera el CMS. */
export function toServerString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** Valor de `<input type="datetime-local">` (`yyyy-MM-ddTHH:mm`). */
export function toInputValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function inputToServer(v: string, endOfDay = false): string {
  if (!v) return ''
  const withSeconds = v.length === 16 ? `${v}:${endOfDay ? '59' : '00'}` : v
  return withSeconds.replace('T', ' ')
}

export type RangePreset = 'today' | 'week' | 'month' | 'none'

export function rangeFor(preset: RangePreset, now = new Date()): { begin: string; end: string } {
  if (preset === 'none') return { begin: '', end: '' }
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0)
  if (preset === 'week') start.setDate(start.getDate() - 6)
  if (preset === 'month') start.setDate(1)
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59)
  return { begin: toInputValue(start), end: toInputValue(end) }
}

export function hoursSince(value: unknown, now = Date.now()): number | undefined {
  const d = toDate(value)
  return d ? (now - d.getTime()) / 3_600_000 : undefined
}
