import type { ParamField, ParamTab } from './types'

export type ParamValue = number | string
export type ParamValues = Record<string, ParamValue | Record<string, ParamValue>>

export const allFields = (tabs: ParamTab[]): ParamField[] => tabs.flatMap((t) => t.groups.flatMap((g) => g.fields))

const isNumeric = (f: ParamField) => f.kind === 'select' || f.kind === 'multi' || f.min !== undefined || f.max !== undefined

/** Lee `P117.P1` / `129` de la respuesta del terminal (tolerante a ausentes). */
export function readValue(resp: Record<string, unknown> | undefined, key: string): string | undefined {
  if (!resp) return undefined
  const [head, sub] = key.split('.')
  let v: unknown = resp[head!]
  if (sub) v = v && typeof v === 'object' ? (v as Record<string, unknown>)[sub] : undefined
  return v === null || v === undefined || typeof v === 'object' ? undefined : String(v)
}

export function fillFromResponse(fields: ParamField[], resp: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of fields) {
    const v = readValue(resp, f.key)
    if (v !== undefined) out[f.key] = v
  }
  return out
}

export function validateField(f: ParamField, raw: string): string | null {
  const v = raw.trim()
  if (v === '') return 'Escribe un valor o desmarca el campo.'
  if (f.maxLength && v.length > f.maxLength) return `Máximo ${f.maxLength} caracteres.`
  if (isNumeric(f)) {
    if (!/^-?\d+$/.test(v)) return 'Debe ser un número entero.'
    const n = Number(v)
    if (f.min !== undefined && n < f.min) return `Debe ser al menos ${f.min}.`
    if (f.max !== undefined && n > f.max) return `Debe ser como máximo ${f.max}.`
    if (f.kind === 'multi' && (n < 0 || n > 0x7fffffff)) return 'Valor fuera de rango.'
    if (f.options && !f.options.some((o) => o.value === n)) {
      if (!f.custom) return 'Elige una de las opciones.'
      if (n < f.custom.min || n > f.custom.max) return `El valor personalizado debe estar entre ${f.custom.min} y ${f.custom.max}.`
    }
  }
  return null
}

/** Construye `vehi_data` solo con los campos marcados («enviar este campo»); las claves `P<n>.P<m>` se anidan. */
export function buildValues(fields: ParamField[], inputs: Record<string, string>, enabled: ReadonlySet<string>): { values: ParamValues; errors: Record<string, string> } {
  const values: ParamValues = {}
  const errors: Record<string, string> = {}
  for (const f of fields) {
    if (!enabled.has(f.key)) continue
    const raw = inputs[f.key] ?? ''
    const err = validateField(f, raw)
    if (err) {
      errors[f.key] = err
      continue
    }
    const v: ParamValue = isNumeric(f) ? Number(raw.trim()) : raw.trim()
    const [head, sub] = f.key.split('.')
    if (sub) {
      const cur = values[head!]
      const obj = cur && typeof cur === 'object' ? cur : {}
      obj[sub] = v
      values[head!] = obj
    } else values[head!] = v
  }
  return { values, errors }
}
