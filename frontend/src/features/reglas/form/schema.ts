/** Esquema declarativo de formularios: lo comparten las reglas, las tareas de actualización y cualquier otro formulario simple. */
export type Value = string | boolean | string[] | string[][]
export type Values = Record<string, Value>

/** Campo de la regla que, además de ir en `param`, se copia a una propiedad de nivel superior. */
export type TopLevel = 'armType' | 'markId' | 'text' | 'selatp'

interface Base {
  id: string
  label: string
  hint?: string
  showIf?: (v: Values) => boolean
  to?: TopLevel
}

export interface Option {
  value: string
  label: string
}

export type Field =
  | (Base & { kind: 'number'; min?: number; max?: number; required?: boolean; def?: number; unit?: string; nonZero?: boolean })
  | (Base & { kind: 'text'; max: number; required?: boolean; multiline?: boolean; def?: string; format?: 'phones' | 'emails' | 'hex' | 'alnum' })
  | (Base & { kind: 'secret'; max: number })
  | (Base & { kind: 'choice'; options: Option[]; def: string })
  | (Base & { kind: 'switch'; def?: boolean })
  | (Base & { kind: 'time'; def?: string; required?: boolean })
  | (Base & { kind: 'date'; def?: string; required?: boolean })
  | (Base & { kind: 'datetime'; def?: string; required?: boolean })
  | (Base & { kind: 'zone'; zone: 'area' | 'line' | 'point'; required?: boolean })
  | (Base & { kind: 'ids'; max: number; required?: boolean })
  | (Base & { kind: 'channels'; required?: boolean })
  | (Base & { kind: 'rows'; columns: Array<{ id: string; label: string; min?: number; max?: number }>; minRows: number })

export type FieldKind = Field['kind']

/** Comprobación entre campos; devuelve [idDelCampo, mensaje] si falla. */
export type Check = (v: Values) => [string, string] | undefined

export const CHANNELS = Array.from({ length: 16 }, (_, i) => String(i + 1))

export function defaultOf(f: Field): Value {
  switch (f.kind) {
    case 'number':
      return f.def !== undefined ? String(f.def) : ''
    case 'text':
      return f.def ?? ''
    case 'choice':
      return f.def
    case 'switch':
      return f.def ?? false
    case 'time':
    case 'date':
    case 'datetime':
      return f.def ?? ''
    case 'channels':
      return []
    case 'rows':
      return Array.from({ length: f.minRows }, () => f.columns.map(() => ''))
    default:
      return ''
  }
}

export function defaultsOf(fields: Field[]): Values {
  const out: Values = {}
  for (const f of fields) out[f.id] = defaultOf(f)
  return out
}

const EMAIL = /^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/

const str = (v: Value | undefined): string => (typeof v === 'string' ? v.trim() : '')

function validateOne(f: Field, v: Value | undefined): string | undefined {
  switch (f.kind) {
    case 'number': {
      const s = str(v)
      if (s === '') return f.required ? 'Este dato es obligatorio.' : undefined
      const n = Number(s)
      if (!Number.isFinite(n)) return 'Escribe un número válido.'
      if (!Number.isInteger(n)) return 'Escribe un número entero.'
      if (f.nonZero && n === 0) return 'No puede ser cero.'
      if (f.min !== undefined && n < f.min) return `Debe ser al menos ${f.min}.`
      if (f.max !== undefined && n > f.max) return `Debe ser como máximo ${f.max}.`
      return undefined
    }
    case 'text': {
      const s = typeof v === 'string' ? v : ''
      if (s.trim() === '') return f.required ? 'Este dato es obligatorio.' : undefined
      if (s.length > f.max) return `Máximo ${f.max} caracteres.`
      if (f.format === 'phones' && s.split(';').some((p) => p.trim() !== '' && !/^\+?\d{3,20}$/.test(p.trim()))) {
        return 'Teléfono no válido; sepáralos con punto y coma.'
      }
      if (f.format === 'emails' && s.split(';').some((p) => p.trim() !== '' && !EMAIL.test(p.trim()))) {
        return 'Correo no válido; sepáralos con punto y coma.'
      }
      if (f.format === 'hex' && !/^[0-9a-fA-F]{6}$/.test(s.trim())) return 'Usa 6 dígitos hexadecimales, por ejemplo FF0000.'
      if (f.format === 'alnum' && !/^[\p{L}\p{N}_ -]+$/u.test(s)) return 'Solo letras, números, espacios, guion y guion bajo.'
      return undefined
    }
    case 'secret':
      return typeof v === 'string' && v.length > f.max ? `Máximo ${f.max} caracteres.` : undefined
    case 'time':
      if (str(v) === '') return f.required ? 'Indica la hora.' : undefined
      return /^\d{2}:\d{2}(:\d{2})?$/.test(str(v)) ? undefined : 'Hora no válida.'
    case 'date':
      if (str(v) === '') return f.required ? 'Indica la fecha.' : undefined
      return Number.isNaN(Date.parse(str(v))) ? 'Fecha no válida.' : undefined
    case 'datetime':
      if (str(v) === '') return f.required ? 'Indica la fecha y hora.' : undefined
      return Number.isNaN(Date.parse(str(v))) ? 'Fecha y hora no válidas.' : undefined
    case 'zone':
      return f.required && str(v) === '' ? 'Elige una zona.' : undefined
    case 'ids': {
      const items = str(v).split(',').map((x) => x.trim()).filter(Boolean)
      if (items.length === 0) return f.required ? 'Elige al menos un tipo.' : undefined
      if (items.some((x) => !/^\d+$/.test(x))) return 'Usa solo códigos numéricos separados por coma.'
      if (new Set(items).size !== items.length) return 'Hay códigos repetidos.'
      return items.length > f.max ? `Máximo ${f.max} ${f.max === 1 ? 'tipo' : 'tipos'}.` : undefined
    }
    case 'channels':
      return f.required && (!Array.isArray(v) || v.length === 0) ? 'Elige al menos un canal.' : undefined
    case 'rows': {
      const rows = (Array.isArray(v) ? v : []) as string[][]
      const filled = rows.filter((r) => r.some((c) => c.trim() !== ''))
      if (filled.length < f.minRows) return `Agrega al menos ${f.minRows} fila${f.minRows > 1 ? 's' : ''}.`
      for (const r of filled) {
        for (let i = 0; i < f.columns.length; i++) {
          const col = f.columns[i]
          const cell = (r[i] ?? '').trim()
          const n = Number(cell)
          if (!col || cell === '' || !Number.isFinite(n)) return `Completa «${col?.label ?? ''}» con un número en cada fila.`
          if (col.min !== undefined && n < col.min) return `«${col.label}» debe ser al menos ${col.min}.`
          if (col.max !== undefined && n > col.max) return `«${col.label}» debe ser como máximo ${col.max}.`
        }
      }
      return undefined
    }
    default:
      return undefined
  }
}

/** Valida los campos visibles y las comprobaciones cruzadas. Devuelve `{ idCampo: mensaje }`. */
export function validateValues(fields: Field[], values: Values, checks: Check[] = []): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of fields) {
    if (f.showIf && !f.showIf(values)) continue
    const msg = validateOne(f, values[f.id])
    if (msg) errors[f.id] = msg
  }
  for (const check of checks) {
    const r = check(values)
    if (r && !errors[r[0]]) errors[r[0]] = r[1]
  }
  return errors
}

const num = (v: Value | undefined) => Number(str(v))

/** Comprobación «mínimo ≤ máximo» sobre dos campos numéricos. */
export const orderCheck =
  (lowId: string, highId: string, message: string, when?: (v: Values) => boolean): Check =>
  (v) => {
    if (when && !when(v)) return undefined
    if (str(v[lowId]) === '' || str(v[highId]) === '') return undefined
    return num(v[lowId]) > num(v[highId]) ? [lowId, message] : undefined
  }

/** Al menos uno de los campos debe ser distinto de cero. */
export const notAllZero =
  (ids: string[], message: string): Check =>
  (v) =>
    ids.every((id) => !(num(v[id]) > 0)) ? [ids[0] ?? '', message] : undefined

/** Campos que ocupan todo el ancho en pantallas de 2 columnas. */
export const isWide = (f: Field) =>
  f.kind === 'channels' || f.kind === 'rows' || f.kind === 'ids' || f.kind === 'switch' || (f.kind === 'text' && !!f.multiline)
