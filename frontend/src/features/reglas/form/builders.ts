import type { Field, Option, TopLevel, Values } from './schema'

type Common = { hint?: string; showIf?: (v: Values) => boolean; to?: TopLevel }

export const num = (
  id: string,
  label: string,
  o: Common & { min?: number; max?: number; req?: boolean; def?: number; unit?: string; nonZero?: boolean } = {},
): Field => {
  const { req, ...rest } = o
  return { kind: 'number', id, label, required: req, ...rest }
}

export const txt = (
  id: string,
  label: string,
  max: number,
  o: Common & { req?: boolean; multiline?: boolean; def?: string; format?: 'phones' | 'emails' | 'hex' | 'alnum' } = {},
): Field => {
  const { req, ...rest } = o
  return { kind: 'text', id, label, max, required: req, ...rest }
}

export const opts = (...pairs: Array<[string, string]>): Option[] => pairs.map(([value, label]) => ({ value, label }))

export const choice = (id: string, label: string, options: Option[], def = options[0]?.value ?? '', o: Common = {}): Field => ({
  kind: 'choice',
  id,
  label,
  options,
  def,
  ...o,
})

export const sw = (id: string, label: string, def = false, o: Common = {}): Field => ({ kind: 'switch', id, label, def, ...o })

export const time = (id: string, label: string, def?: string, o: Common & { req?: boolean } = {}): Field => {
  const { req = true, ...rest } = o
  return { kind: 'time', id, label, def, required: req, ...rest }
}

export const date = (id: string, label: string, def?: string, o: Common & { req?: boolean } = {}): Field => {
  const { req = true, ...rest } = o
  return { kind: 'date', id, label, def, required: req, ...rest }
}

export const zone = (label = 'Zona', kind: 'area' | 'line' | 'point' = 'area', o: Common & { id?: string } = {}): Field => ({
  kind: 'zone',
  id: 'markId',
  label,
  zone: kind,
  required: true,
  to: 'markId',
  ...o,
})

export const alarmIds = (max: number, o: Common & { id?: string; label?: string } = {}): Field => {
  const { id = 'alarmTypes', label = 'Tipos de alarma', ...rest } = o
  return { kind: 'ids', id, label, max, required: true, to: 'selatp', ...rest }
}

export const rows = (
  id: string,
  label: string,
  columns: Array<{ id: string; label: string; min?: number; max?: number }>,
  minRows = 1,
): Field => ({ kind: 'rows', id, label, columns, minRows })

export const IDLING = opts(['0', 'Todos los estados'], ['1', 'Solo con ACC encendido'], ['2', 'Solo con ACC apagado'])
export const YES_NO = opts(['0', 'No'], ['1', 'Sí'])
export const PRIORITY = opts(['1', 'Alta'], ['2', 'Media'], ['3', 'Baja'])
export const SPEED = { min: 0, max: 999, unit: 'km/h' }

/** Niveles de alarma 1–5: un interruptor y cinco minutos. */
export const levelFields = (prefix: string, unit: string, max: number): Field[] => [
  sw(`${prefix}Levels`, 'Alarma por niveles'),
  ...['One', 'Two', 'Three', 'Four', 'Five'].map((n, i) =>
    num(`${prefix}Level${n}`, `Nivel ${i + 1}`, { req: true, min: 1, max, unit, showIf: (v) => v[`${prefix}Levels`] === true }),
  ),
]
