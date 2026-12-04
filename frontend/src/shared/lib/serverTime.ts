/**
 * Única conversión entre la hora del navegador y la del servidor CMSV6.
 * Las pantallas muestran y piden fechas en hora local (`dd/mm/aaaa hh:mm`); el CMS espera
 * y devuelve fechas en su propia hora. Si el servidor está en otra zona, basta con llamar a
 * `setServerOffsetMinutes` una vez (minutos respecto de UTC); sin valor se asume la misma zona.
 */
export type DateMode = 'date' | 'datetime' | 'month'

let serverOffsetMinutes: number | null = null

export function setServerOffsetMinutes(minutes: number | null): void {
  serverOffsetMinutes = minutes
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** Hora local → partes. */
function parts(d: Date) {
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() }
}

export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const isoMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const isoDateTime = (d: Date) => `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Interpreta un valor de los campos nativos (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`, `YYYY-MM`) como hora local. */
export function parseLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?(?:T(\d{2}):(\d{2}))?$/.exec(value)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1), Number(m[4] ?? 0), Number(m[5] ?? 0))
  return Number.isNaN(d.getTime()) ? null : d
}

/** Pasa una hora local a la hora de pared del servidor. */
function toServerWall(local: Date): Date {
  if (serverOffsetMinutes === null) return local
  const utc = local.getTime()
  const shifted = new Date(utc + serverOffsetMinutes * 60_000 + local.getTimezoneOffset() * 60_000)
  return shifted
}

/** Valor para los parámetros `begintime`/`endtime` del CMS. `end` completa el último segundo del rango. */
export function toServerParam(value: string, mode: DateMode, edge: 'start' | 'end' = 'start'): string {
  const local = parseLocal(value)
  if (!local) return value
  const s = parts(toServerWall(local))
  if (mode === 'month') return `${s.y}-${pad(s.mo)}`
  if (mode === 'date') return `${s.y}-${pad(s.mo)}-${pad(s.d)}`
  return `${s.y}-${pad(s.mo)}-${pad(s.d)} ${pad(s.h)}:${pad(s.mi)}:${edge === 'end' ? '59' : '00'}`
}

/** Instante (ms desde 1970) devuelto por el CMS → `dd/mm/aaaa hh:mm` en hora local. */
export function formatEpoch(ms: number, withTime = true): string {
  const d = new Date(ms)
  if (Number.isNaN(d.getTime())) return ''
  const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
  return withTime ? `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}` : date
}

/** Texto de fecha del CMS (`2026-12-03` o `2026-12-03 15:04:05`) → `dd/mm/aaaa [hh:mm]`; lo demás se devuelve igual. */
export function formatServerText(text: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2})?)?$/.exec(text)
  if (!m) return text
  return m[4] ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : `${m[3]}/${m[2]}/${m[1]}`
}
