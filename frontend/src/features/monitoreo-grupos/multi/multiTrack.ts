import { toDegrees } from '../../monitoreo/data/normalize'

export const MAX_VEHICLES = 16
export const MAX_RANGE_DAYS = 7
export const PAGE_RECORDS = 500
/** Tope de páginas por vehículo (500 puntos cada una): evita consultas interminables. */
export const MAX_PAGES = 40
export const MAX_DRAWN_POINTS = 1500
export const CONCURRENCY = 3

export interface TrackPoint {
  lat: number
  lng: number
  /** `YYYY-MM-DD HH:mm:ss` (hora del servidor). */
  time: string | null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Formato que pide el CMS: `yyyy-MM-dd HH:mm:ss`. Las horas se interpretan en la hora del servidor. */
export function toServerTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** Valor de `<input type="datetime-local">` (`yyyy-MM-ddTHH:mm`). */
export const toInputValue = (d: Date): string => `${toServerTime(d).slice(0, 10)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export function defaultRange(now = new Date()): { start: string; end: string } {
  const s = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
  const e = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0)
  return { start: toInputValue(s), end: toInputValue(e) }
}

/** Mensaje de error si la consulta no es válida; null si lo es. */
export function validateQuery(vehicleCount: number, startInput: string, endInput: string): string | null {
  if (vehicleCount === 0) return 'Elige al menos un vehículo.'
  const s = new Date(startInput)
  const e = new Date(endInput)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 'Indica la fecha y hora de inicio y de fin.'
  if (s > e) return 'La fecha de inicio no puede ser posterior a la de fin.'
  if (e.getTime() - s.getTime() > MAX_RANGE_DAYS * 86_400_000) return `El rango no puede pasar de ${MAX_RANGE_DAYS} días.`
  return null
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object'

export interface TrackPage {
  points: TrackPoint[]
  /** Filas que devolvió el CMS en la página (con y sin posición válida). */
  rows: number
  cacheKey: string | null
}

/** Normaliza una página de `StandardTrackAction_query` (forma inferida del código de CMSV6: tolera campos ausentes). */
export function parseTrackPage(raw: unknown): TrackPage {
  const r = isRecord(raw) ? raw : {}
  const infos = Array.isArray(r.infos) ? r.infos : []
  const points: TrackPoint[] = []
  for (const it of infos) {
    if (!isRecord(it)) continue
    if (it.isGpsValid === false || it.isGpsValid === 0 || it.isGpsValid === 'false') continue
    const lat = toDegrees(it.geocoderLat ?? it.lat ?? it.weiDu)
    const lng = toDegrees(it.geocoderLng ?? it.lng ?? it.jingDu)
    if (lat === null || lng === null || (lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue
    points.push({ lat, lng, time: typeof it.gpsTime === 'string' ? it.gpsTime : null })
  }
  const key = r.cacheKey ?? (isRecord(r.pagination) ? r.pagination.cacheKey : null)
  return { points, rows: infos.length, cacheKey: typeof key === 'string' && key ? key : null }
}

const R = 6371.0088
export function haversineKm(a: TrackPoint, b: TrackPoint): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

const toMs = (t: string | null): number | null => {
  if (!t) return null
  const ms = Date.parse(t.replace(' ', 'T'))
  return Number.isNaN(ms) ? null : ms
}

/** Distancia por GPS; descarta saltos imposibles (> 250 km/h entre dos puntos con hora). */
export function trackDistanceKm(points: TrackPoint[]): number {
  let km = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    const d = haversineKm(a, b)
    const ta = toMs(a.time)
    const tb = toMs(b.time)
    if (ta !== null && tb !== null && tb > ta && d / ((tb - ta) / 3_600_000) > 250) continue
    km += d
  }
  return km
}

/** Reduce puntos para dibujar, conservando primero y último. */
export function decimate<T>(points: T[], max = MAX_DRAWN_POINTS): T[] {
  if (points.length <= max || max < 3) return points
  const step = (points.length - 1) / (max - 1)
  const out: T[] = []
  for (let i = 0; i < max - 1; i++) out.push(points[Math.round(i * step)]!)
  out.push(points[points.length - 1]!)
  return out
}

export interface DistanceBand {
  id: string
  label: string
  min: number
  /** Exclusivo; Infinity = sin tope. */
  max: number
  count: number
}

const BANDS: Array<[number, number, string]> = [
  [0, 10, '0 a 10'], [10, 50, '10 a 50'], [50, 100, '50 a 100'], [100, 300, '100 a 300'], [300, 500, '300 a 500'], [500, 1000, '500 a 1000'], [1000, Infinity, 'más de 1000'],
]

/** Rangos de distancia con al menos un vehículo (igual que el filtro de CMSV6). */
export function distanceBands(kms: number[]): DistanceBand[] {
  return BANDS.map(([min, max, label]) => ({ id: `${min}`, label, min, max, count: kms.filter((k) => k >= min && k < max).length })).filter((b) => b.count > 0)
}

/** Ejecuta tareas con concurrencia acotada y cancelación; no lanza: cada tarea gestiona sus errores. */
export async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>, signal?: AbortSignal): Promise<void> {
  let next = 0
  const lane = async () => {
    while (next < items.length && !signal?.aborted) {
      const item = items[next++]!
      await worker(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane))
}
