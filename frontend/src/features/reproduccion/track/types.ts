export interface TrackCapture {
  fileType: number // 0 normal, 1 alarma
  alarmType: string
  mediaType: number // 0 foto, 1 video
  loc: number
  channel: number
  devIdno: string
  time: string
  size: number
  path: string
  length: number
  offset: number
  label: string
}

export interface TrackPoint {
  index: number
  devIdno: string
  timeMs: number
  /** Texto original del servidor (hora del servidor). */
  timeRaw: string
  lat: number
  lng: number
  /** Coordenada para dibujar (ya convertida por el servidor al mapa elegido). */
  mapLat: number
  mapLng: number
  address: string
  /** km/h */
  speed: number
  status1: number
  alarmTypes: string[]
  recvMs: number | null
  /** m */
  totalKm: number | null
  rangeKm: number | null
  rangeKmGps: number | null
  valid: boolean
  drift: boolean
  resend: boolean
  captures: TrackCapture[]
  driver: string
  driverId: string
  oil: number | null
  water: number | null
}

export interface TrackSummary {
  count: number
  validCount: number
  invalidCount: number
  resendCount: number
  alarmCount: number
  begin: number | null
  end: number | null
  durationSec: number
  drivingSec: number
  parkedSec: number
  maxSpeed: number
  avgSpeed: number
  avgDrivingSpeed: number
  km: number
  kmGps: number
  startAddress: string
  endAddress: string
}

export interface StopRange {
  index: number
  startIdx: number
  endIdx: number
  begin: number
  end: number
  durationSec: number
  accumulatedSec: number
  lat: number
  lng: number
  address: string
  km: number | null
}

export interface RangeRow {
  index: number
  startIdx: number
  endIdx: number
  begin: number
  end: number
  durationSec: number
  label: string
  km: number | null
  startAddress: string
  endAddress: string
  maxSpeed?: number
  speedAtStart?: number
}

export type TrackMode = 'normal' | 'safety'

export interface TrackQuery {
  vehicleId: number
  plate: string
  devIdno: string
  begin: Date
  end: Date
  parkTimeSec: number
  distanceKm: number
  showInvalid: boolean
  mode: TrackMode
  /** Máscara de filtros del recorrido normal (`filterGps`): bit0 velocidad 0, bit1 lat/lng 0, bit2 sin posición, bit3 fotos. */
  filterGps?: number
}
