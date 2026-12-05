import type { FieldDef, SectionDef, Secrets, Values } from './types'

export const MASK = '••••••••'

const TRUE = new Set(['1', 'true', 'yes', 'on'])

export function isVisible(f: FieldDef, v: Values): boolean {
  return f.showIf ? f.showIf(v) : true
}

export function getPath(raw: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), raw)
}

const emptyish = (x: unknown) => x === undefined || x === null || x === ''

export function flagsLength(f: FieldDef): number {
  return f.flags?.length ?? 0
}

/**
 * Convierte la respuesta cruda del CMS en valores de formulario. Los secretos NUNCA se copian:
 * solo se anota si existen (`secretSet`), para mostrar la máscara.
 */
export function readValues(fields: FieldDef[], raw: Record<string, unknown>): { values: Values; secretSet: Record<string, boolean> } {
  const values: Values = {}
  const secretSet: Record<string, boolean> = {}
  for (const f of fields) {
    const r = getPath(raw, f.readKey ?? f.key)
    switch (f.type) {
      case 'secret':
        secretSet[f.key] = !emptyish(r)
        values[f.key] = ''
        break
      case 'pairs': {
        const p = f.pairs
        const addrs = p && !emptyish(getPath(raw, p.addressKey)) ? String(getPath(raw, p.addressKey)).split(';') : []
        values[f.key] = addrs.map((a, src) => ({ a, p: '', src }))
        break
      }
      case 'switch':
        values[f.key] = emptyish(r) ? Boolean(f.default) : (r === true || TRUE.has(String(r).toLowerCase())) !== Boolean(f.invert)
        break
      case 'list':
        values[f.key] = emptyish(r) ? [] : String(r).split(f.sep ?? ';').filter((s) => s !== '')
        break
      case 'flags': {
        const n = flagsLength(f)
        values[f.key] = String(emptyish(r) ? '' : r).padEnd(n, '0')
        break
      }
      default:
        values[f.key] = emptyish(r) ? (f.default !== undefined ? String(f.default) : '') : String(r)
    }
  }
  return { values, secretSet }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function changedKeys(fields: FieldDef[], values: Values, baseline: Values): Set<string> {
  const s = new Set<string>()
  for (const f of fields) {
    if (f.type === 'readonly') continue
    if (f.type === 'secret') {
      if (typeof values[f.key] === 'string' && values[f.key] !== '') s.add(f.key)
    } else if (f.type === 'pairs') {
      if (!same(values[f.key], baseline[f.key])) s.add(f.key)
    } else if (!same(values[f.key], baseline[f.key])) s.add(f.key)
  }
  return s
}

export function sectionDirty(section: SectionDef, values: Values, baseline: Values): boolean {
  return changedKeys(section.fields, values, baseline).size > 0
}

function encode(f: FieldDef, v: unknown): string | number {
  switch (f.type) {
    case 'switch':
      return (f.invert ? !v : v) ? '1' : '0'
    case 'number':
      return v === '' || v === undefined ? '' : Number(v)
    case 'list':
      return (v as string[]).join(f.sep ?? ';')
    default:
      return String(v ?? '')
  }
}

export interface PairRow {
  a: string
  p: string
  src: number
}

/** Secretos vigentes: el valor nuevo si el usuario lo cambió; si no, el que el CMS tiene hoy (leído justo antes de guardar). */
export function resolveSecrets(fields: FieldDef[], values: Values, fresh: Secrets): Secrets {
  const out: Secrets = {}
  for (const f of fields) {
    if (f.type === 'secret') {
      const v = values[f.key]
      out[f.key] = typeof v === 'string' && v !== '' ? v : String(fresh[f.key] ?? '')
    } else if (f.type === 'pairs') {
      const old = (fresh[f.key] as string[] | undefined) ?? []
      out[f.key] = (values[f.key] as PairRow[]).map((r) => (r.p !== '' ? r.p : (old[r.src] ?? '')))
    }
  }
  return out
}

/** Extrae solo los secretos de una respuesta cruda del CMS; viven únicamente en memoria. */
export function secretsFromRaw(fields: FieldDef[], raw: Record<string, unknown>): Secrets {
  const out: Secrets = {}
  for (const f of fields) {
    if (f.type === 'secret') out[f.key] = String(getPath(raw, f.readKey ?? f.key) ?? '')
    else if (f.type === 'pairs' && f.pairs) {
      const s = getPath(raw, f.pairs.secretKey)
      out[f.key] = emptyish(s) ? [] : String(s).split(';')
    }
  }
  return out
}

export const hasSecrets = (section: SectionDef) => section.fields.some((f) => f.type === 'secret' || f.type === 'pairs')

/** Cuerpo por defecto: todos los campos de la sección, con los secretos vigentes ya fusionados. */
export function toBody(section: SectionDef, values: Values, secrets: Secrets): Record<string, unknown> {
  if (section.save?.build) return section.save.build(values, secrets)
  const body: Record<string, unknown> = {}
  for (const f of section.fields) {
    if (f.type === 'readonly') continue
    if (f.type === 'secret') body[f.saveKey ?? f.key] = secrets[f.key] ?? ''
    else if (f.type === 'pairs' && f.pairs) {
      const rows = values[f.key] as PairRow[]
      body[f.pairs.addressKey] = rows.map((r) => r.a).join(';')
      body[f.pairs.secretKey] = (secrets[f.key] as string[]).join(';')
    } else body[f.saveKey ?? f.key] = encode(f, values[f.key])
  }
  return body
}

export function validateField(f: FieldDef, value: unknown, all: Values): string | undefined {
  if (f.type === 'readonly') return undefined
  const str = typeof value === 'string' ? value.trim() : ''
  if (f.type === 'pairs' && f.pairs) {
    const rows = value as PairRow[]
    const seen = new Set<string>()
    for (const r of rows) {
      const a = r.a.trim()
      if (!a) return `Cada ${f.pairs.addressLabel.toLowerCase()} es obligatorio.`
      const bad = f.pairs.validateAddress?.(a)
      if (bad) return bad
      if (seen.has(a.toLowerCase())) return `«${a}» está repetido.`
      seen.add(a.toLowerCase())
      if (r.p === '' && r.src < 0) return `Escribe ${f.pairs.secretLabel.toLowerCase()} de «${a}».`
    }
    return f.validate?.(value, all)
  }
  if (f.type === 'secret') {
    if (str && f.maxLength && str.length > f.maxLength) return `Máximo ${f.maxLength} caracteres.`
    return f.validate?.(value, all)
  }
  if (f.required) {
    const empty = f.type === 'list' ? (value as string[]).length === 0 : f.type === 'switch' ? false : str === ''
    if (empty) return 'Este dato es obligatorio.'
  }
  if (f.type === 'number' && str !== '') {
    const n = Number(str)
    if (!Number.isFinite(n)) return 'Escribe un número.'
    if (!f.decimal && !Number.isInteger(n)) return 'Escribe un número entero.'
    if (f.min !== undefined && n < f.min) return f.max !== undefined ? `Debe estar entre ${f.min} y ${f.max}.` : `Debe ser ${f.min} o más.`
    if (f.max !== undefined && n > f.max) return f.min !== undefined ? `Debe estar entre ${f.min} y ${f.max}.` : `Debe ser ${f.max} o menos.`
  }
  if ((f.type === 'text' || f.type === 'textarea') && str !== '') {
    if (f.maxLength && str.length > f.maxLength) return `Máximo ${f.maxLength} caracteres.`
    if (f.pattern && !f.pattern.test(str)) return f.patternMessage ?? 'El formato no es válido.'
  }
  if (f.type === 'select' && f.required && str === '') return 'Elige una opción.'
  return f.validate?.(value, all)
}

export function validateSection(section: SectionDef, values: Values): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of section.fields) {
    if (!isVisible(f, values)) continue
    const e = validateField(f, values[f.key], values)
    if (e) errors[f.key] = e
  }
  return errors
}

export const PORT = { type: 'number', min: 0, max: 65535 } as const
export const HOST_RE = /^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?$/
