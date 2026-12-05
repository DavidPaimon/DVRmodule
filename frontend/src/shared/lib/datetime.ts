/** Único punto de conversión de fechas entre el CMS (hora del servidor) y el navegador (hora local). */

const pad = (n: number) => String(n).padStart(2, '0')

const parse = (v: unknown): Date | null => {
  if (v === undefined || v === null || v === '') return null
  // «aaaa-mm-dd hh:mm:ss» sin zona: se toma como hora local.
  const d = typeof v === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(v) ? new Date(v.replace(' ', 'T')) : new Date(typeof v === 'number' || /^\d+$/.test(String(v)) ? Number(v) : String(v))
  return Number.isNaN(d.getTime()) ? null : d
}

/** Valor para `<input type="datetime-local">` (aaaa-mm-ddThh:mm, hora local). Acepta ISO, milisegundos o «aaaa-mm-dd hh:mm:ss». */
export function toLocalInput(v: unknown): string {
  const d = parse(v)
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ''
}

/** Instante ISO (UTC) desde un valor de `datetime-local`; es lo que el CMS recibe cuando la acción espera un `Date`. */
export function localInputToIso(v: string): string {
  const d = parse(v)
  return d ? d.toISOString() : ''
}

/** «aaaa-mm-dd hh:mm:ss» en hora local, el formato de los controladores de tareas del CMS. */
export function localInputToStamp(v: string): string {
  const d = parse(v)
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : ''
}

/** `datetime-local` del instante actual (más `minutes`). */
export function nowLocalInput(minutes = 0): string {
  return toLocalInput(new Date(Date.now() + minutes * 60_000))
}

/** Presentación `dd/mm/aaaa hh:mm`. */
export function formatLocal(v: unknown): string {
  const d = parse(v)
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'
}
