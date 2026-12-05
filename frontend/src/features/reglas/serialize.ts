import { MEDIA_FIELDS, NAME_FIELD, SCOPE_FIELDS, toSeconds } from './commonFields'
import { CHANNELS, defaultsOf, type Field, type Value, type Values } from './form/schema'
import type { RuleType } from './ruleTypes'

/** Fila de regla tal como la devuelve el CMS (campos inferidos del análisis). */
export interface RuleRow {
  id?: number | string
  name?: string
  type?: number | string
  param?: string
  text?: string
  armType?: number | string
  matchAllVehi?: number | string
  globalShare?: number | string
  beginTime?: number | string
  endTime?: number | string
  repeatReminder?: number | string
  notifyVehicleContact?: number | string
  markId?: number | string
  selatp?: string
  updateTime?: string
  company?: { id?: number; name?: string }
}

export type RulePayload = Record<string, string | number>

const DAY = 86400

/** Campos del formulario de un tipo, en el orden en que se muestran: nombre, parámetros y «más opciones». */
export function fieldsOf(type: RuleType): { main: Field[]; more: Field[] } {
  const media = type.light ? [] : MEDIA_FIELDS.filter((f) => !(type.ownVoice && f.id === 'voice'))
  return { main: [NAME_FIELD, ...type.fields], more: [...media, ...SCOPE_FIELDS] }
}

export const allFields = (type: RuleType): Field[] => {
  const { main, more } = fieldsOf(type)
  return [...main, ...more]
}

export function defaultValues(type: RuleType): Values {
  return defaultsOf(allFields(type))
}

const hms = (secs: number): string => {
  const s = ((secs % DAY) + DAY) % DAY
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

const full = (t: string): string => (/^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t)

const bits = (v: Value | undefined): string => {
  const set = new Set(Array.isArray(v) ? (v as string[]) : [])
  return CHANNELS.map((c) => (set.has(c) ? '1' : '0')).join('')
}
const fromBits = (s: string): string[] => CHANNELS.filter((_c, i) => s[i] === '1')

function encode(f: Field, v: Value | undefined): string {
  switch (f.kind) {
    case 'switch':
      return v === true ? '1' : '0'
    case 'channels':
      return bits(v)
    case 'rows':
      return ((Array.isArray(v) ? v : []) as string[][])
        .filter((r) => r.some((c) => c.trim() !== ''))
        .map((r) => r.map((c) => c.trim()).join(';'))
        .join('|')
    case 'ids':
      return String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean).join(';')
    case 'text':
      return encodeURIComponent(String(v ?? ''))
    default:
      return String(v ?? '').trim()
  }
}

function decode(f: Field, raw: string): Value {
  switch (f.kind) {
    case 'switch':
      return raw === '1'
    case 'channels':
      return fromBits(raw)
    case 'rows': {
      const rs = raw === '' ? [] : raw.split('|').map((r) => r.split(';'))
      const base = defaultsOf([f])[f.id] as string[][]
      return rs.length >= base.length ? rs : [...rs, ...base.slice(rs.length)]
    }
    case 'ids':
      return raw.split(';').filter(Boolean).join(',')
    case 'text':
      try {
        return decodeURIComponent(raw)
      } catch {
        return raw
      }
    default:
      return raw
  }
}

const paramFields = (type: RuleType): Field[] => {
  const { main, more } = fieldsOf(type)
  const media = more.filter((f) => ['camera', 'cameraCh', 'video', 'videoCh', 'phone', 'mail'].includes(f.id))
  return [...media, ...main.filter((f) => f.id !== NAME_FIELD.id)]
}

const dueMask = (v: Value | undefined) =>
  String(v ?? '').split(',').map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n >= 0 && n < 31).reduce((a, n) => a | (1 << n), 0)
const dueIds = (mask: number) => Array.from({ length: 31 }, (_, i) => i).filter((i) => (mask & (1 << i)) !== 0).join(',')

/** Convierte los valores del formulario a lo que espera `StandardVehicleRuleAction_mergeVehicleRule`. */
export function buildPayload(type: RuleType, values: Values, id?: string | number): RulePayload {
  const out: RulePayload = { name: String(values.name ?? '').trim(), type: type.id }
  if (id !== undefined) out.id = id
  out.param = paramFields(type).map((f) => encode(f, values[f.id])).join(',')

  if (type.light) {
    out.beginTime = 0
    out.endTime = DAY - 1
  } else {
    const b = toSeconds(full(String(values.timeBegin ?? '00:00:00')))
    let e = toSeconds(full(String(values.timeEnd ?? '23:59:59')))
    if (e < b) e += DAY
    out.beginTime = b
    out.endTime = e
    out.repeatReminder = (Number(values.repeat) || 0) * 60
    out.notifyVehicleContact = (values.notifySms === true ? 1 : 0) | (values.notifyVoice === true ? 2 : 0)
  }
  out.matchAllVehi = values.matchAll === true ? 1 : 0
  out.globalShare = values.globalShare === true ? 1 : 0

  const voices: string[] = []
  for (const f of allFields(type)) {
    if (f.showIf && !f.showIf(values)) {
      if (f.to === 'text') voices.push('')
      continue
    }
    const v = values[f.id]
    if (f.to === 'text') voices.push(String(v ?? '').trim())
    else if (f.to === 'armType') out.armType = f.kind === 'ids' ? dueMask(v) : Number(v) || 0
    else if (f.to === 'markId' && String(v ?? '') !== '') out.markId = String(v)
    else if (f.to === 'selatp' && String(v ?? '') !== '') out.selatp = String(v).split(',').map((x) => x.trim()).filter(Boolean).join(',')
  }
  if (voices.some((x) => x !== '')) out.text = voices.join(';')
  return out
}

/** Inversa de `buildPayload`: rellena el formulario desde una fila del CMS. */
export function parseRule(type: RuleType, row: RuleRow): Values {
  const values = defaultValues(type)
  values.name = row.name ?? ''
  const parts = String(row.param ?? '').split(',')
  paramFields(type).forEach((f, i) => {
    const raw = parts[i]
    if (raw !== undefined && raw !== '') values[f.id] = decode(f, raw)
  })
  if (!type.light) {
    if (row.beginTime !== undefined) values.timeBegin = hms(Number(row.beginTime))
    if (row.endTime !== undefined) values.timeEnd = hms(Number(row.endTime))
    values.repeat = String(Math.round((Number(row.repeatReminder) || 0) / 60))
    const n = Number(row.notifyVehicleContact) || 0
    values.notifySms = (n & 1) !== 0
    values.notifyVoice = (n & 2) !== 0
  }
  values.matchAll = Number(row.matchAllVehi) === 1
  values.globalShare = Number(row.globalShare) === 1

  const voices = String(row.text ?? '').split(';')
  let vi = 0
  for (const f of allFields(type)) {
    if (f.to === 'text') values[f.id] = voices[vi++] ?? ''
    else if (f.to === 'armType' && row.armType !== undefined) values[f.id] = f.kind === 'ids' ? dueIds(Number(row.armType)) : String(row.armType)
    else if (f.to === 'markId' && row.markId !== undefined && row.markId !== '') values[f.id] = String(row.markId)
    else if (f.to === 'selatp' && row.selatp) values[f.id] = String(row.selatp)
  }
  return values
}
