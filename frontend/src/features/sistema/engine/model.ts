import type { CmsParams } from '../../../shared/api/cms'
import type { FieldDef, SectionDef, Values } from './types'

export const MASK = '••••••••'

const TRUE = new Set(['1', 'true', 'yes', 'on'])

export function isVisible(f: FieldDef, v: Values): boolean {
  return f.showIf ? f.showIf(v) : true
}

function getPath(raw: Record<string, unknown>, key: string): unknown {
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
      case 'switch':
        values[f.key] = emptyish(r) ? Boolean(f.default) : r === true || TRUE.has(String(r).toLowerCase())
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
      return v ? '1' : '0'
    case 'number':
      return v === '' || v === undefined ? '' : Number(v)
    case 'list':
      return (v as string[]).join(f.sep ?? ';')
    default:
      return String(v ?? '')
  }
}

/** Parámetros por defecto: todos los campos de la sección salvo secretos sin cambiar. */
export function toParams(section: SectionDef, values: Values): { params: CmsParams; changedSecrets: Set<string> } {
  const changedSecrets = new Set<string>()
  const params: CmsParams = {}
  for (const f of section.fields) {
    if (f.type === 'readonly') continue
    if (f.type === 'secret') {
      const v = values[f.key]
      if (typeof v === 'string' && v !== '') {
        changedSecrets.add(f.key)
        params[f.saveKey ?? f.key] = v
      }
      continue
    }
    params[f.saveKey ?? f.key] = encode(f, values[f.key])
  }
  if (section.save?.build) return { params: section.save.build(values, changedSecrets), changedSecrets }
  return { params, changedSecrets }
}

export function validateField(f: FieldDef, value: unknown, all: Values): string | undefined {
  if (f.type === 'readonly') return undefined
  const str = typeof value === 'string' ? value.trim() : ''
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
