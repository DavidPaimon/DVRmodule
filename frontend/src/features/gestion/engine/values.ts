import type { Row, Values } from './types'

export function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const key of path.split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

/** Copia con la ruta asignada (no muta la entrada). */
export function setPath<T extends Row>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.')
  if (!head) return obj
  if (rest.length === 0) return { ...obj, [head]: value }
  const child = obj[head]
  const base = child && typeof child === 'object' && !Array.isArray(child) ? (child as Row) : {}
  return { ...obj, [head]: setPath(base, rest.join('.'), value) }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Fechas del CMS: texto `AAAA-MM-DD[ hh:mm:ss]` o milisegundos; 1969/1970 = «sin fecha». */
export function toDateInput(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number') {
    const d = new Date(value)
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return ''
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value))
  if (!m) return ''
  if (Number(m[1]) <= 1970) return ''
  return `${m[1]}-${m[2]}-${m[3]}`
}

export function toDateTimeInput(value: unknown): string {
  if (typeof value === 'number') {
    const d = new Date(value)
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return ''
    return `${toDateInput(value)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(String(value ?? ''))
  return m && toDateInput(m[1]) ? `${m[1]}T${m[2]}:${m[3]}` : toDateInput(value)
}

/** `AAAA-MM-DD` → fecha mostrada `dd/mm/aaaa`; vacío para «sin fecha». */
export function showDate(value: unknown): string {
  const iso = toDateInput(value)
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export function showDateTime(value: unknown): string {
  const iso = toDateTimeInput(value)
  if (!iso) return '—'
  const [date, time] = iso.split('T')
  const [y, m, d] = date!.split('-')
  return time ? `${d}/${m}/${y} ${time}` : `${d}/${m}/${y}`
}

export function text(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

/** Mapea el registro a los valores del formulario según los campos declarados. */
export function recordToValues(record: Row, names: Array<{ name: string; read?: string[]; type: string }>): Values {
  const out: Values = {}
  for (const f of names) {
    const keys = [f.name, ...(f.read ?? [])]
    let raw: unknown
    for (const k of keys) {
      raw = getPath(record, k)
      if (raw !== undefined && raw !== null) break
    }
    if (f.type === 'checkbox') out[f.name] = raw === 1 || raw === true || raw === '1'
    else if (f.type === 'date') out[f.name] = toDateInput(raw)
    else if (f.type === 'datetime') out[f.name] = toDateTimeInput(raw)
    else if (f.type === 'password') out[f.name] = ''
    else out[f.name] = raw === null || raw === undefined ? '' : String(raw)
  }
  return out
}
