import type { TrackCapture, TrackPoint } from './types'
import { parseServerDate } from '../lib/dates'

type Raw = Record<string, unknown>

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : null
}
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

/** `lng/lat` crudos del CMS: enteros en millonésimas de grado (standardStatus.js: `jingDu / 1000000`). */
export function toDegrees(v: number | null): number {
  return v === null ? 0 : v / 1e6
}
/** `mlng/mlat`: ya vienen en grados, convertidos al mapa elegido (standardStatus.getMapLngLat). */
const mapDeg = (v: number | null): number | null => (v === null || v === 0 ? null : v)

function toCapture(r: Raw): TrackCapture {
  return {
    fileType: num(r.ft) ?? 0,
    alarmType: str(r.at),
    mediaType: num(r.mt) ?? 0,
    loc: num(r.loc) ?? 2,
    channel: num(r.chn) ?? 0,
    devIdno: str(r.did),
    time: str(r.time),
    size: num(r.fz) ?? 0,
    path: str(r.fp),
    length: num(r.fz) ?? 0,
    offset: num(r.fo) ?? 0,
    label: str(r.label),
  }
}

function alarmList(r: Raw): string[] {
  const a = r.alarmType ?? r.atp ?? r.alarm
  if (Array.isArray(a)) return a.map(str).filter(Boolean)
  const s = str(a)
  return s ? s.split(/[,;|]/).map((x) => x.trim()).filter(Boolean) : []
}

/** Normaliza `infos[]` de StandardTrackAction_query. Descarta registros sin `id` (como CMSV6). Tolerante a nulos. */
export function normalizeTrackPage(infos: unknown, startIndex = 0): TrackPoint[] {
  if (!Array.isArray(infos)) return []
  const out: TrackPoint[] = []
  for (const item of infos) {
    if (!item || typeof item !== 'object') continue
    const r = item as Raw
    const devIdno = str(r.id)
    if (!devIdno) continue
    const timeRaw = str(r.gt ?? r.gpsTime ?? r.tm ?? r.time)
    const t = parseServerDate(timeRaw)
    const lat = toDegrees(num(r.lat))
    const lng = toDegrees(num(r.lng))
    const mapLat = mapDeg(num(r.mlat)) ?? lat
    const mapLng = mapDeg(num(r.mlng)) ?? lng
    const s1 = num(r.s1) ?? 0
    const rt = parseServerDate(str(r.rt))
    out.push({
      index: startIndex + out.length,
      devIdno,
      timeMs: t?.getTime() ?? 0,
      timeRaw,
      lat,
      lng,
      mapLat,
      mapLng,
      address: str(r.ps),
      speed: (num(r.sp) ?? 0) / 10,
      status1: s1,
      alarmTypes: alarmList(r),
      recvMs: rt?.getTime() ?? null,
      totalKm: num(r.lc),
      rangeKm: num(r.lcVal),
      rangeKmGps: num(r.lcValGps),
      valid: !(lat === 0 && lng === 0),
      drift: num(r.driftGps) === 1,
      resend: Math.floor(s1 / 32768) % 2 === 1,
      captures: Array.isArray(r.capture) ? (r.capture as Raw[]).map(toCapture) : [],
      driver: str(r.dinfo),
      driverId: str(r.driSw ?? r.driJn),
      oil: num(r.ol ?? r.oil),
      water: num(r.water),
    })
  }
  return out
}

export interface TrackPageResult {
  points: TrackPoint[]
  cacheKey: string
  currentPage: number
  totalPages: number
  result: number
  message: string
}

export function normalizeTrackResponse(raw: unknown, startIndex: number): TrackPageResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Raw
  const pg = (r.pagination && typeof r.pagination === 'object' ? r.pagination : {}) as Raw
  const totalPages = num(pg.totalPages) ?? 1
  return {
    points: normalizeTrackPage(r.infos, startIndex),
    cacheKey: str(r.cacheKey),
    currentPage: num(pg.currentPage) ?? 1,
    totalPages: Math.max(1, totalPages),
    result: num(r.result) ?? 0,
    message: str(r.resultTip ?? r.message),
  }
}

export interface MonthDays {
  /** Día del mes (1-31) con datos. */
  days: Set<number>
  /** km por día. */
  km: Map<number, number | null>
}

export function normalizeMonthDays(raw: unknown, month: string): MonthDays {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Raw
  const infos = (r.infos && typeof r.infos === 'object' ? r.infos : {}) as Raw
  const mask = num(infos.trackGps) ?? 0
  const days = new Set<number>()
  for (let d = 1; d <= 31; d++) if (Math.floor(mask / 2 ** (d - 1)) % 2 === 1) days.add(d)
  const km = new Map<number, number | null>()
  const daily = (r.mapDailyRun && typeof r.mapDailyRun === 'object' ? r.mapDailyRun : {}) as Raw
  for (const [k, v] of Object.entries(daily)) {
    if (!k.startsWith(month)) continue
    const day = Number(k.slice(8, 10))
    const m = num(v)
    if (day) {
      km.set(day, m === null ? null : m / 1000)
      if (m !== null) days.add(day)
    }
  }
  return { days, km }
}
