import type { EntityConfig, Field, Mode, Values } from './types'
import { getPath } from './values'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^[0-9+()\-\s]{3,30}$/
const URL_RE = /^https?:\/\/\S+$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
}

export function validateField(f: Field, values: Values, mode: Mode): string | undefined {
  const value = getPath(values, f.name) ?? values[f.name]
  const required = f.required === true || (f.required === 'create' && mode === 'create')
  if (f.type === 'checkbox') return undefined
  if (isEmpty(value)) return required ? `Escribe ${f.label.toLowerCase()}.` : f.validate?.(value, values, mode)
  const s = String(value)
  if (f.maxLength && s.length > f.maxLength) return `${f.label} admite hasta ${f.maxLength} caracteres.`
  if (f.noSpaces && /\s/.test(s)) return `${f.label} no admite espacios.`
  if (f.type === 'number') {
    const n = Number(s.replace(',', '.'))
    if (!Number.isFinite(n)) return `${f.label} debe ser un número.`
    if (f.integer && !Number.isInteger(n)) return `${f.label} debe ser un número entero.`
    if (f.min !== undefined && n < f.min) return `${f.label} no puede ser menor que ${f.min}.`
    if (f.max !== undefined && n > f.max) return `${f.label} no puede ser mayor que ${f.max}.`
  }
  if (f.type === 'email' && !EMAIL.test(s)) return 'Escribe un correo válido, por ejemplo nombre@empresa.com.'
  if (f.type === 'phone' && !PHONE.test(s)) return 'Escribe un teléfono válido (solo números, +, - y paréntesis).'
  if (f.type === 'url' && !URL_RE.test(s)) return 'La dirección debe empezar por http:// o https://.'
  if ((f.type === 'date') && !DATE.test(s)) return `${f.label} debe tener formato válido.`
  if (f.pattern && !f.pattern.test(s)) return f.patternMessage ?? `${f.label} no tiene un formato válido.`
  return f.validate?.(value, values, mode)
}

/** Devuelve los errores por campo; vacío = válido. Solo valida los campos visibles en el modo. */
export function validateForm(cfg: Pick<EntityConfig, 'fields' | 'check'>, values: Values, mode: Mode): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of cfg.fields) {
    if (f.only && f.only !== mode) continue
    if (f.createOnly && mode !== 'create') continue
    const msg = validateField(f, values, mode)
    if (msg) errors[f.name] = msg
  }
  for (const [k, v] of Object.entries(cfg.check?.(values, mode) ?? {})) if (v) errors[k] = v
  return errors
}

const ACTION = /^[A-Za-z0-9]+Action_[A-Za-z0-9_]+$/
const REST = /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*\/[A-Za-z0-9_]+(\.action)?$/

/** Esquema de un catálogo: devuelve los problemas encontrados (vacío = válido). */
export function validateCatalog(cfg: EntityConfig): string[] {
  const out: string[] = []
  const bad = (m: string) => out.push(`${cfg.id}: ${m}`)
  if (!cfg.id || !cfg.menuName || !cfg.title || !cfg.singular) bad('faltan id, menuName, title o singular')
  if (typeof cfg.rowId !== 'function' || typeof cfg.rowLabel !== 'function') bad('faltan rowId o rowLabel')
  const endpoint = (a: string | undefined, rest: boolean | undefined, what: string) => {
    if (!a) return bad(`${what} sin acción`)
    if (!(rest ? REST : ACTION).test(a)) bad(`${what}: acción no válida «${a}»`)
  }
  endpoint(cfg.list?.action, cfg.list?.rest, 'list')
  if (cfg.find) {
    endpoint(cfg.find.action, cfg.find.rest, 'find')
    if (!cfg.find.idParam) bad('find sin idParam')
  }
  if (cfg.save) {
    endpoint(cfg.save.action, cfg.save.rest, 'save')
    if (!['json-field', 'body', 'form'].includes(cfg.save.encoding)) bad('save.encoding inválido')
  }
  if (cfg.remove) {
    endpoint(cfg.remove.action, cfg.remove.rest, 'remove')
    if (!cfg.remove.idParam) bad('remove sin idParam')
    if (cfg.remove.batch) endpoint(cfg.remove.batch.action, cfg.remove.rest, 'remove.batch')
  }
  if (!cfg.readOnly && cfg.save && cfg.fields.length === 0) bad('editable sin campos')
  if (cfg.columns.length === 0) bad('sin columnas')
  const keys = new Set<string>()
  for (const c of cfg.columns) {
    if (!c.key || !c.header) bad('columna sin key o header')
    if (keys.has(c.key)) bad(`columna repetida «${c.key}»`)
    keys.add(c.key)
    if (!c.render && !c.path) bad(`columna «${c.key}» sin path ni render`)
    if (/^[A-ZÁÉÍÓÚÑ\s]{4,}$/.test(c.header)) bad(`columna «${c.key}» en mayúsculas`)
  }
  const names = new Set<string>()
  for (const f of cfg.fields) {
    if (!f.name || !f.label) bad('campo sin name o label')
    if (names.has(f.name)) bad(`campo repetido «${f.name}»`)
    names.add(f.name)
    if (f.type === 'select' && !f.options?.length && !f.source) bad(`campo «${f.name}» select sin opciones`)
    if (f.type === 'company' && f.options) bad(`campo «${f.name}» company no lleva opciones`)
    if (f.maxLength !== undefined && f.maxLength <= 0) bad(`campo «${f.name}» maxLength inválido`)
    if (f.min !== undefined && f.max !== undefined && f.min > f.max) bad(`campo «${f.name}» min > max`)
    if (f.options) {
      const vs = new Set(f.options.map((o) => o.value))
      if (vs.size !== f.options.length) bad(`campo «${f.name}» con opciones repetidas`)
    }
  }
  for (const f of cfg.list?.filters ?? []) {
    if (!f.param || !f.label) bad('filtro sin param o label')
    if (f.type === 'select' && !f.options?.length) bad(`filtro «${f.param}» sin opciones`)
  }
  for (const a of [...(cfg.rowActions ?? []), ...(cfg.bulkActions ?? [])]) {
    if (!a.id || !a.label || typeof a.run !== 'function' || typeof a.success !== 'function') bad(`acción «${a.id}» incompleta`)
  }
  return out
}
