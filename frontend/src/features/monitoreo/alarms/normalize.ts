import type { Alarm, AlarmGps } from './types'

type Rec = Record<string, unknown>
const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {})
const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : d
}
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

const INVALID_POS = new Set(['0,0', '0.000000,0.000000', '0.000003,0.000001', '0.000003,0.000002', '0.000002,0.000002'])

function normalizeGps(raw: unknown): AlarmGps {
  const g = rec(raw)
  const mlat = g.mlat ?? g.lat
  const mlng = g.mlng ?? g.lng
  const hasPos = mlat !== undefined && mlat !== null && mlat !== '' && mlng !== undefined && mlng !== null && mlng !== ''
  const lat = hasPos ? num(mlat, NaN) : NaN
  const lng = hasPos ? num(mlng, NaN) : NaN
  const key = `${lat},${lng}`
  const valid = Number.isFinite(lat) && Number.isFinite(lng) && !INVALID_POS.has(key) && !(lat === 0 && lng === 0)
  const sp = g.sp === undefined || g.sp === null || g.sp === '' ? null : num(g.sp, NaN)
  return {
    lat: valid ? lat : null,
    lng: valid ? lng : null,
    valid,
    time: str(g.gt).slice(0, 19) || null,
    speedKmh: sp === null || !Number.isFinite(sp) ? null : sp / 10,
    recId: num(g.t4),
    pk: num(g.pk),
    address: str(g.ps) || null,
  }
}

/**
 * Normaliza un mensaje de `alarmlist[]` (inicio o fin de una alarma). Tolerante a nulos y campos ausentes:
 * devuelve null si no hay dispositivo ni tipo.
 */
export function normalizeAlarm(raw: unknown, batch = 0): Alarm | null {
  const a = rec(raw)
  const devIdno = str(a.DevIDNO ?? a.devIdno ?? a.devIDNO)
  const type = num(a.type, NaN)
  if (!devIdno || !Number.isFinite(type)) return null
  const time = str(a.time)
  const stTypeRaw = num(a.stType)
  const stType = stTypeRaw === 0 ? type : stTypeRaw
  const p1 = num(a.p1)
  const isStart = type === 149 ? (p1 & 4) === 0 : stTypeRaw === 0 || type === stTypeRaw
  const guidRaw = str(a.guid).replace(/[^\w./]/g, '')
  const img = str(a.img)
  const hd = a.hd
  return {
    guid: guidRaw || `${devIdno}-${stType}-${time}`,
    devIdno,
    time,
    type,
    stType,
    info: num(a.info),
    p1,
    p2: num(a.p2),
    p3: num(a.p3),
    p4: num(a.p4),
    desc: str(a.desc),
    img,
    mediaNum: Math.max(0, parseInt(img, 10) || 0),
    handled: hd === true || hd === 1 || hd === '1' || Boolean(rec(a.userHandleInfo).content),
    handleContent: str(a.hdc) || str(rec(a.userHandleInfo).content),
    isStart,
    gps: normalizeGps(a.Gps ?? a.gps),
    company: str(a.con),
    cache: a.cache === true,
    batch,
  }
}

/** Extrae `{alarms, more}` de la respuesta del servidor (`alarmlist` o `alarmList`). */
export function normalizeAlarmResponse(raw: unknown): { alarms: unknown[]; more: number } {
  const r = rec(raw)
  const list = r.alarmlist ?? r.alarmList
  return { alarms: Array.isArray(list) ? list : [], more: Math.max(0, num(r.more)) }
}
