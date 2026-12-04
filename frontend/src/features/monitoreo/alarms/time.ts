/**
 * Único punto de conversión de fechas de alarmas. El CMS entrega `YYYY-MM-DD HH:mm:ss` en hora del servidor
 * sin zona; se interpreta como hora local del navegador (supuesto declarado: servidor y operador en la misma zona).
 */
const SERVER_TIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/

export function parseServerTime(value: string | null | undefined): number | null {
  if (!value) return null
  const m = SERVER_TIME.exec(value)
  if (!m) return null
  const t = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])).getTime()
  return Number.isFinite(t) ? t : null
}

const two = (n: number) => String(n).padStart(2, '0')

/** `dd/mm/aaaa hh:mm`. */
export function formatDateTime(value: string | number | null | undefined): string {
  const ms = typeof value === 'number' ? value : parseServerTime(value)
  if (ms === null || ms === undefined) return '—'
  const d = new Date(ms)
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`
}

/** Epoch en segundos (campo `Time` de la atención). */
export function toEpochSeconds(value: string | null | undefined): number | null {
  const ms = parseServerTime(value)
  return ms === null ? null : Math.floor(ms / 1000)
}

export function formatDuration(startMs: number | null, endMs: number | null): string {
  if (startMs === null || endMs === null || endMs < startMs) return '—'
  const s = Math.round((endMs - startMs) / 1000)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${s % 60} s`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}
