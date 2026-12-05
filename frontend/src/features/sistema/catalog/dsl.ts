import type { FieldDef, Option } from '../engine/types'

type Extra = Partial<Omit<FieldDef, 'key' | 'label' | 'type'>>
const mk = (type: FieldDef['type']) => (key: string, label: string, o: Extra = {}): FieldDef => ({ key, label, type, ...o })

export const text = mk('text')
export const area = mk('textarea')
export const num = mk('number')
export const sw = mk('switch')
export const secret = mk('secret')
export const ro = mk('readonly')
export const list = mk('list')
export const sel = (key: string, label: string, options: Option[], o: Extra = {}): FieldDef => ({ key, label, type: 'select', options, ...o })
export const opts = (...pairs: Array<[string, string]>): Option[] => pairs.map(([value, label]) => ({ value, label }))
export const flags = (key: string, label: string, labels: string[], o: Extra = {}): FieldDef => ({ key, label, type: 'flags', flags: labels, ...o })

export const port = (key: string, label: string, o: Extra = {}) => num(key, label, { min: 0, max: 65535, required: true, ...o })
const IP_RE = /^[A-Za-z0-9]([A-Za-z0-9.*_:-]*[A-Za-z0-9*])?$/
export const host = (key: string, label: string, o: Extra = {}) =>
  text(key, label, { maxLength: 64, pattern: IP_RE, patternMessage: 'Escribe una IP o un nombre de dominio válido.', ...o })
