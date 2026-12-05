import type { LatLng, Marker, RawMarker, Shape } from './types'

/** Tipos de marca del CMS. */
export const MARKER_TYPE = { point: 1, rectangle: 2, polygon: 3, route: 4, circle: 10 } as const

const R = 6371008.8
const rad = (d: number) => (d * Math.PI) / 180

export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0])
  const dLon = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const validLat = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90
export const validLon = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180
const validPos = (p: LatLng) => validLat(p[0]) && validLon(p[1])

export function rectanglePoints(a: LatLng, b: LatLng): LatLng[] {
  return [
    [a[0], a[1]],
    [a[0], b[1]],
    [b[0], b[1]],
    [b[0], a[1]],
  ]
}

const cross = (o: LatLng, a: LatLng, b: LatLng) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1])

function segmentsCross(p1: LatLng, p2: LatLng, p3: LatLng, p4: LatLng): boolean {
  const d1 = cross(p3, p4, p1)
  const d2 = cross(p3, p4, p2)
  const d3 = cross(p1, p2, p3)
  const d4 = cross(p1, p2, p4)
  return d1 * d2 < 0 && d3 * d4 < 0
}

/** Un polígono simple no tiene lados que se crucen entre sí. */
export function selfIntersects(points: LatLng[]): boolean {
  const n = points.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1)
      if (adjacent) continue
      const a1 = points[i]
      const a2 = points[(i + 1) % n]
      const b1 = points[j]
      const b2 = points[(j + 1) % n]
      if (a1 && a2 && b1 && b2 && segmentsCross(a1, a2, b1, b2)) return true
    }
  }
  return false
}

/** Devuelve un mensaje de error en español o `undefined` si la forma es válida. */
export function validateShape(shape: Shape | null): string | undefined {
  if (!shape) return 'Dibuja la forma en el mapa.'
  switch (shape.kind) {
    case 'point':
      return validPos(shape.pos) ? undefined : 'Latitud o longitud fuera de rango.'
    case 'circle':
      if (!validPos(shape.center)) return 'Latitud o longitud fuera de rango.'
      if (!(shape.radius > 0)) return 'El radio debe ser mayor que cero.'
      return shape.radius > 999999 ? 'El radio es demasiado grande.' : undefined
    case 'rectangle':
      if (!validPos(shape.a) || !validPos(shape.b)) return 'Latitud o longitud fuera de rango.'
      return shape.a[0] === shape.b[0] || shape.a[1] === shape.b[1] ? 'El rectángulo no tiene área; separa más las esquinas.' : undefined
    case 'polygon':
      if (shape.points.length < 3) return 'El polígono necesita al menos 3 vértices.'
      if (!shape.points.every(validPos)) return 'Hay vértices fuera de rango.'
      return selfIntersects(shape.points) ? 'Los lados del polígono se cruzan; corrige los vértices.' : undefined
    case 'route':
      if (shape.points.length < 2) return 'La ruta necesita al menos 2 puntos.'
      return shape.points.every(validPos) ? undefined : 'Hay puntos fuera de rango.'
  }
}

export interface GeometryPayload {
  markerType: number
  jingDu: string
  weiDu: string
  /** 0 salvo en círculos (AreaInfo.js). */
  radius: number
}

const join = (xs: number[]) => xs.map((n) => +n.toFixed(6)).join(',')

/** Geometría en el formato de `addMark`/`editMark`: `jingDu` longitudes y `weiDu` latitudes (listas separadas por coma). */
export function toGeometryPayload(shape: Shape): GeometryPayload {
  switch (shape.kind) {
    case 'point':
      return { markerType: MARKER_TYPE.point, jingDu: join([shape.pos[1]]), weiDu: join([shape.pos[0]]), radius: 0 }
    case 'circle':
      return { markerType: MARKER_TYPE.circle, jingDu: join([shape.center[1]]), weiDu: join([shape.center[0]]), radius: Math.round(shape.radius) }
    case 'rectangle':
      // markerType 2 con las dos esquinas opuestas; el orden exacto lo confirma una marca real del CMS.
      return { markerType: MARKER_TYPE.rectangle, jingDu: join([shape.a[1], shape.b[1]]), weiDu: join([shape.a[0], shape.b[0]]), radius: 0 }
    case 'polygon':
      return { markerType: MARKER_TYPE.polygon, jingDu: join(shape.points.map((p) => p[1])), weiDu: join(shape.points.map((p) => p[0])), radius: 0 }
    case 'route':
      return { markerType: MARKER_TYPE.route, jingDu: join(shape.points.map((p) => p[1])), weiDu: join(shape.points.map((p) => p[0])), radius: 0 }
  }
}

const nums = (s: string | undefined) => (s ?? '').split(',').filter((x) => x.trim() !== '').map((x) => Number(x))

/** Lee la geometría de una marca del CMS. Devuelve `null` si no trae coordenadas utilizables. */
export function shapeFromMarker(m: RawMarker): Shape | null {
  const type = Number(m.m ?? m.markerType ?? 0)
  const lons = m.jingDu !== undefined ? nums(m.jingDu) : m.lon !== undefined ? [Number(m.lon)] : []
  const lats = m.weiDu !== undefined ? nums(m.weiDu) : m.lat !== undefined ? [Number(m.lat)] : []
  const count = Math.min(lons.length, lats.length)
  if (count === 0) return null
  const pts: LatLng[] = Array.from({ length: count }, (_, i) => [lats[i] as number, lons[i] as number])
  const radius = Number(m.radius ?? 0)
  if (!pts.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null
  const first = pts[0] as LatLng
  if (type === MARKER_TYPE.circle) return radius > 0 ? { kind: 'circle', center: first, radius } : { kind: 'point', pos: first }
  if (type === MARKER_TYPE.rectangle) {
    if (pts.length === 4) return { kind: 'rectangle', a: pts[0] as LatLng, b: pts[2] as LatLng }
    return pts.length === 2 ? { kind: 'rectangle', a: pts[0] as LatLng, b: pts[1] as LatLng } : null
  }
  if (type === MARKER_TYPE.route) return pts.length >= 2 ? { kind: 'route', points: pts } : null
  if (type === MARKER_TYPE.polygon) {
    return pts.length >= 3 ? { kind: 'polygon', points: pts } : null
  }
  return { kind: 'point', pos: first }
}

export function normalizeMarker(m: RawMarker): Marker {
  return {
    id: String(m.i),
    name: m.n ?? m.name ?? '',
    markerType: Number(m.m ?? m.markerType ?? 1),
    areaType: Number(m.t ?? 0),
    share: Number(m.s ?? m.share ?? 0),
    color: (m.color ?? 'FF0000').replace('#', ''),
    placeType: Number(m.tt ?? m.type ?? 12),
    remark: m.remark ?? '',
    shape: shapeFromMarker(m),
    mapType: m.mapType ?? m.mt,
  }
}

export function boundsOf(shape: Shape): [LatLng, LatLng] {
  const pts: LatLng[] =
    shape.kind === 'point' ? [shape.pos] : shape.kind === 'circle' ? [shape.center] : shape.kind === 'rectangle' ? [shape.a, shape.b] : shape.points
  const lats = pts.map((p) => p[0])
  const lons = pts.map((p) => p[1])
  return [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]]
}
