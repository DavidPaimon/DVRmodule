import type { RangeRow, StopRange, TrackPoint, TrackSummary } from './types'

export const SAFETY_EXCLUDED_ALARMS = ['11', '428', '49', '429', '211']

/** Tipos de alarma de las pestañas de Alarmas (análisis 17, 2.2). */
export const ALARM_TABS = [
  { id: '11', label: 'Exceso de velocidad' },
  { id: '428', label: 'Advertencia de exceso de velocidad' },
  { id: '49', label: 'Conducción por fatiga' },
  { id: '429', label: 'Advertencia de conducción por fatiga' },
] as const

const toRad = (d: number) => (d * Math.PI) / 180
export function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

const sec = (ms: number) => Math.max(0, Math.round(ms / 1000))

/** Km del rango según el servidor (último valor informado, en m -> km) o suma geográfica de respaldo. */
export function rangeKm(points: TrackPoint[], gps = false): number {
  for (let i = points.length - 1; i >= 0; i--) {
    const v = gps ? points[i]!.rangeKmGps : points[i]!.rangeKm
    if (v !== null) return v / 1000
  }
  let m = 0
  let prev: TrackPoint | null = null
  for (const p of points) {
    if (!p.valid || p.drift) continue
    if (prev) m += haversineM(prev, p)
    prev = p
  }
  return m / 1000
}

export function computeSummary(points: TrackPoint[], stops: StopRange[]): TrackSummary {
  const n = points.length
  const first = points[0]
  const last = points[n - 1]
  const begin = first?.timeMs ?? null
  const end = last?.timeMs ?? null
  const durationSec = begin !== null && end !== null ? sec(end - begin) : 0
  const parkedSec = stops.reduce((a, s) => a + s.durationSec, 0)
  const moving = points.filter((p) => p.speed > 0)
  const maxSpeed = points.reduce((m, p) => Math.max(m, p.speed), 0)
  const km = rangeKm(points)
  const drivingSec = Math.max(0, durationSec - parkedSec)
  return {
    count: n,
    validCount: points.filter((p) => p.valid).length,
    invalidCount: points.filter((p) => !p.valid).length,
    resendCount: points.filter((p) => p.resend).length,
    alarmCount: points.filter((p) => p.alarmTypes.length > 0).length,
    begin,
    end,
    durationSec,
    drivingSec,
    parkedSec,
    maxSpeed,
    avgSpeed: durationSec > 0 ? km / (durationSec / 3600) : 0,
    avgDrivingSpeed: moving.length ? moving.reduce((a, p) => a + p.speed, 0) / moving.length : 0,
    km,
    kmGps: rangeKm(points, true),
    startAddress: first?.address ?? '',
    endAddress: last?.address ?? '',
  }
}

/** Paradas: tramos consecutivos de velocidad 0 con duración >= umbral (s). */
export function deriveStops(points: TrackPoint[], minSec: number): StopRange[] {
  const out: StopRange[] = []
  let start = -1
  const close = (endIdx: number) => {
    if (start < 0) return
    const a = points[start]!
    const b = points[endIdx]!
    const durationSec = sec(b.timeMs - a.timeMs)
    if (durationSec >= minSec && durationSec > 0) {
      const prev = out[out.length - 1]
      out.push({
        index: out.length + 1,
        startIdx: start,
        endIdx,
        begin: a.timeMs,
        end: b.timeMs,
        durationSec,
        accumulatedSec: (prev?.accumulatedSec ?? 0) + durationSec,
        lat: a.mapLat,
        lng: a.mapLng,
        address: a.address,
        km: a.totalKm !== null ? a.totalKm / 1000 : null,
      })
    }
    start = -1
  }
  points.forEach((p, i) => {
    if (p.valid && p.speed === 0) {
      if (start < 0) start = i
    } else if (start >= 0) {
      close(i - 1)
    }
  })
  if (start >= 0) close(points.length - 1)
  return out
}

function runsOf(points: TrackPoint[], pred: (p: TrackPoint, i: number) => boolean, label: string): RangeRow[] {
  const out: RangeRow[] = []
  let s = -1
  const close = (e: number) => {
    const a = points[s]!
    const b = points[e]!
    out.push({
      index: out.length + 1,
      startIdx: s,
      endIdx: e,
      begin: a.timeMs,
      end: b.timeMs,
      durationSec: sec(b.timeMs - a.timeMs),
      label,
      km: a.rangeKm !== null && b.rangeKm !== null ? (b.rangeKm - a.rangeKm) / 1000 : null,
      startAddress: a.address,
      endAddress: b.address,
      maxSpeed: points.slice(s, e + 1).reduce((m, p) => Math.max(m, p.speed), 0),
      speedAtStart: a.speed,
    })
    s = -1
  }
  points.forEach((p, i) => {
    if (pred(p, i)) {
      if (s < 0) s = i
    } else if (s >= 0) close(i - 1)
  })
  if (s >= 0) close(points.length - 1)
  return out
}

/** Alarmas: puntos consecutivos con el mismo tipo se fusionan en un registro. */
export const mergeAlarms = (points: TrackPoint[], type: string): RangeRow[] => runsOf(points, (p) => p.alarmTypes.includes(type), type)
/** Reenviados (bit 15 de status1): puntos adyacentes se fusionan. */
export const mergeResend = (points: TrackPoint[]): RangeRow[] => runsOf(points, (p) => p.resend, 'Reenviado')

/** Discontinuo: salto > 6000 m, o 3 saltos seguidos entre 2000 y 6000 m. */
export function detectLost(points: TrackPoint[]): RangeRow[] {
  const valid = points.filter((p) => p.valid)
  const out: RangeRow[] = []
  let streak = 0
  for (let i = 1; i < valid.length; i++) {
    const d = haversineM(valid[i - 1]!, valid[i]!)
    streak = d >= 2000 && d <= 6000 ? streak + 1 : 0
    if (d > 6000 || streak >= 3) {
      const a = valid[i - 1]!
      const b = valid[i]!
      out.push({
        index: out.length + 1,
        startIdx: a.index,
        endIdx: b.index,
        begin: a.timeMs,
        end: b.timeMs,
        durationSec: sec(b.timeMs - a.timeMs),
        label: 'Discontinuo',
        km: d / 1000,
        startAddress: a.address,
        endAddress: b.address,
      })
      streak = 0
    }
  }
  return out
}

export type CompareOp = 'gte' | 'lte' | 'eq' | 'range'
export const COMPARE_OPS: Array<{ id: CompareOp; label: string }> = [
  { id: 'gte', label: 'Mayor o igual que' },
  { id: 'lte', label: 'Menor o igual que' },
  { id: 'eq', label: 'Igual a' },
  { id: 'range', label: 'Entre' },
]
export function compare(op: CompareOp, v: number, min: number, max: number): boolean {
  switch (op) {
    case 'gte': return v >= min
    case 'lte': return v <= min
    case 'eq': return v === min
    case 'range': return v >= min && v <= max
  }
}

export type DataFilterKind = 'interrupt' | 'speed' | 'park' | 'untargeted' | 'recv'
export const DATA_FILTERS: Array<{ id: DataFilterKind; label: string; unit: string }> = [
  { id: 'interrupt', label: 'Interrupción (duración sin datos)', unit: 's' },
  { id: 'speed', label: 'Velocidad', unit: 'km/h' },
  { id: 'park', label: 'Aparcamiento (tiempo)', unit: 's' },
  { id: 'untargeted', label: 'Sin posición (duración)', unit: 's' },
  { id: 'recv', label: 'Diferencia de hora de recepción', unit: 's' },
]

/** Interrupción: huecos entre puntos consecutivos mayores al umbral. */
function interruptions(points: TrackPoint[]): RangeRow[] {
  const out: RangeRow[] = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    out.push({ index: out.length + 1, startIdx: a.index, endIdx: b.index, begin: a.timeMs, end: b.timeMs, durationSec: sec(b.timeMs - a.timeMs), label: 'Interrupción', km: null, startAddress: a.address, endAddress: b.address })
  }
  return out
}

export function applyDataFilter(kind: DataFilterKind, op: CompareOp, min: number, max: number, points: TrackPoint[], stops: StopRange[]): { rows: RangeRow[]; pointRows: TrackPoint[] } {
  switch (kind) {
    case 'speed':
      return { rows: [], pointRows: points.filter((p) => compare(op, p.speed, min, max)) }
    case 'recv':
      return { rows: [], pointRows: points.filter((p) => p.recvMs !== null && compare(op, Math.abs(p.timeMs - p.recvMs) / 1000, min, max)) }
    case 'interrupt':
      return { rows: interruptions(points).filter((r) => compare(op, r.durationSec, min, max)), pointRows: [] }
    case 'untargeted':
      return { rows: runsOf(points, (p) => !p.valid, 'Sin posición').filter((r) => compare(op, r.durationSec, min, max)), pointRows: [] }
    case 'park':
      return {
        rows: stops.filter((s) => compare(op, s.durationSec, min, max)).map((s, i) => ({ index: i + 1, startIdx: s.startIdx, endIdx: s.endIdx, begin: s.begin, end: s.end, durationSec: s.durationSec, label: 'Aparcamiento', km: s.km, startAddress: s.address, endAddress: s.address })),
        pointRows: [],
      }
  }
}

export interface DriverSign {
  index: number
  startIdx: number
  endIdx: number
  driver: string
  begin: number
  end: number
  durationSec: number
  km: number | null
  startAddress: string
  endAddress: string
}

/** Fichaje de conductor: puntos consecutivos con el mismo conductor. */
export function groupDriverSigns(points: TrackPoint[]): DriverSign[] {
  const out: DriverSign[] = []
  let cur: { s: number; e: number; key: string } | null = null
  const close = () => {
    if (!cur) return
    const a = points[cur.s]!
    const b = points[cur.e]!
    out.push({ index: out.length + 1, startIdx: cur.s, endIdx: cur.e, driver: a.driver, begin: a.timeMs, end: b.timeMs, durationSec: sec(b.timeMs - a.timeMs), km: a.rangeKm !== null && b.rangeKm !== null ? (b.rangeKm - a.rangeKm) / 1000 : null, startAddress: a.address, endAddress: b.address })
    cur = null
  }
  points.forEach((p, i) => {
    const key = `${p.driverId}|${p.driver}`
    if (!p.driver && !p.driverId) return close()
    if (cur && cur.key === key) cur.e = i
    else {
      close()
      cur = { s: i, e: i, key }
    }
  })
  close()
  return out
}

/** Análisis de kilometraje entre dos puntos (índices 1-based, start < end). Devuelve null si no son válidos. */
export function analyzeMileage(points: TrackPoint[], start: number, end: number): { km: number; kmGps: number; seconds: number } | null {
  if (!(start > 0 && end <= points.length && start < end)) return null
  const slice = points.slice(start - 1, end)
  let m = 0
  let prev: TrackPoint | null = null
  for (const p of slice) {
    if (!p.valid || p.drift) continue
    if (prev) m += haversineM(prev, p)
    prev = p
  }
  const a = slice[0]!
  const b = slice[slice.length - 1]!
  const dev = a.rangeKm !== null && b.rangeKm !== null ? (b.rangeKm - a.rangeKm) / 1000 : m / 1000
  return { km: dev, kmGps: m / 1000, seconds: sec(b.timeMs - a.timeMs) }
}

/** Rangos de velocidad para colorear la línea; el texto de la leyenda acompaña siempre al color. */
export const SPEED_BANDS = [
  { id: 0, label: '0 km/h (detenido)', max: 0, color: '#6b7280' },
  { id: 1, label: '1 a 40 km/h', max: 40, color: '#2563eb' },
  { id: 2, label: '41 a 80 km/h', max: 80, color: '#d97706' },
  { id: 3, label: 'Más de 80 km/h', max: Infinity, color: '#dc2626' },
] as const
export function speedBand(speed: number): number {
  if (speed <= 0) return 0
  if (speed <= 40) return 1
  if (speed <= 80) return 2
  return 3
}

export function pointsToRows(points: TrackPoint[]): unknown[][] {
  return points.map((p) => [p.index + 1, p.timeRaw, p.speed, p.rangeKm !== null ? p.rangeKm / 1000 : '', p.lat, p.lng, p.address, p.alarmTypes.join(' '), p.driver])
}
