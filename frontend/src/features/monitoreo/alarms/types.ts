/** Modelos de las alarmas en vivo (doc 13, secciones 3 y 4). */

export interface AlarmGps {
  /** Coordenadas del mapa del usuario (`mlng/mlat`); null si el GPS no es válido. */
  lat: number | null
  lng: number | null
  valid: boolean
  /** Hora GPS recortada a 19 caracteres. */
  time: string | null
  /** km/h (el CMS envía 1/10 km/h). */
  speedKmh: number | null
  /** Id de registro (`Gps.t4`), se usa al atender. */
  recId: number
  /** En el tipo 130: origen 100/144/150. */
  pk: number
  /** Dirección ya resuelta por el servidor. */
  address: string | null
}

/** Un mensaje del servidor (inicio o fin de una alarma). */
export interface Alarm {
  guid: string
  devIdno: string
  /** `YYYY-MM-DD HH:mm:ss` hora del servidor. */
  time: string
  type: number
  /** Tipo de inicio. */
  stType: number
  info: number
  p1: number
  p2: number
  p3: number
  p4: number
  desc: string
  /** Ruta de imagen o número de adjuntos (seguridad activa). */
  img: string
  mediaNum: number
  /** Atención previa registrada en servidor. */
  handled: boolean
  handleContent: string
  isStart: boolean
  gps: AlarmGps
  company: string
  /** Llegó repuesta de la caché local (no dispara sonido ni popups). */
  cache: boolean
  batch: number
}

export interface AlarmEvent {
  guid: string
  devIdno: string
  stType: number
  start: Alarm | null
  end: Alarm | null
  handled: boolean
  handleContent: string
  handleWay: number
  rowKey: string
  /** Ya contó para armSum (solo guid nuevo). */
  batch: number
}

export type MainCategory = 'safety' | 'speed' | 'fatigue' | 'displacement' | 'fence' | 'other' | 'clock'

export interface AlarmCategory {
  main: MainCategory
  sub: string
}

/** Fila de la tabla: un vehículo en una categoría (última alarma + contadores). */
export interface AlarmRow {
  key: string
  main: MainCategory
  vehicleId: number | null
  devIdno: string
  plate: string
  company: string
  driver: string
  last: AlarmEvent
  /** Alarmas distintas (guid) de la fila. */
  armSum: number
  aiArmSum: number
  armSumHandled: number
  guids: string[]
  /** Contador creciente: la fila más reciente tiene el mayor. */
  index: number
}

export interface VehicleRef {
  id: number
  plate: string
  company: string
  driver?: string
  disabled?: boolean
  outOfService?: boolean
}

export type NoticeKind = 'inspection' | 'risk' | 'sharedVideo' | 'talk' | 'control' | 'info'

export interface Notice {
  id: string
  kind: NoticeKind
  time: string
  devIdno: string
  plate: string
  text: string
  alarm: Alarm
}
