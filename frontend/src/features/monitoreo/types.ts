/** Tipos públicos del núcleo de Monitoreo. Todo lo que sale de CMSV6 se normaliza a estos modelos. */

export interface Team {
  id: number
  name: string
  /** null = empresa raíz. */
  parentId: number | null
  level: number
}

export interface Device {
  /** devIdno: es la clave con la que `statusEx` identifica el estado. */
  id: string
  sim: string
  model: number | null
  channels: number
  channelNames: string[]
}

export interface Vehicle {
  id: number
  plate: string
  abbr: string
  teamId: number
  /** Nombre del equipo directo (grupo/flota o la propia empresa). */
  teamName: string
  companyId: number
  companyName: string
  /** Nombre del grupo si el vehículo cuelga de un equipo que no es la empresa raíz; si no, ''. */
  groupName: string
  devices: Device[]
  devIdnos: string[]
  iconType: number
  vehicleType: number | null
  /** 0 normal · 1 reparación · 2 inhabilitado · 3 atrasos. */
  usageStatus: number
  /** Vencimiento del servicio (ms epoch) si el servicio de pago está habilitado. */
  serviceEnd: number | null
  speedLimit: number | null
  channelCount: number
  channelNames: string[]
  linesOperation: string
  /** Observación del vehículo; puede traer `chnParse|` (remapeo de canales). */
  remark?: string
}

export interface Fleet {
  teams: Team[]
  vehicles: Vehicle[]
}

/** Estado crudo-normalizado de un dispositivo (una fila de `status[]`). */
export interface DeviceStatus {
  id: string
  online: boolean
  /** `YYYY-MM-DD HH:mm:ss`, sin zona (hora del servidor). */
  gpsTime: string | null
  lat: number | null
  lng: number | null
  speedKmh: number
  headingDeg: number
  mileageKm: number | null
  altitude: number
  s1: number
  s2: number
  s3: number
  s4: number
  parkSeconds: number
  address: string | null
  satellites: number | null
  /** 0 3G · 1 WiFi · 2 cable · 3 4G · 4 5G. */
  network: number | null
  fuel: number | null
  temps: number[]
  driverName: string | null
}

export type StatusMap = Record<string, DeviceStatus>

/** Estado visual (prioridad de `getVehicleIcon` en CMSV6). */
export type VehicleState = 'offline' | 'invalid' | 'alarm' | 'moving' | 'idle' | 'parked'

export interface LiveStatus {
  state: VehicleState
  online: boolean
  gpsValid: boolean
  /** Quieto (velocidad 0 o bit de parado). */
  still: boolean
  /** null si no se conoce. */
  acc: boolean | null
  speedKmh: number
  headingDeg: number
  lat: number | null
  lng: number | null
  gpsTime: string | null
  address: string | null
  mileageKm: number | null
  alarms: string[]
  /** Textos de estado (red, ACC, parqueo...). */
  info: string[]
  driverName: string | null
  /** Horas desde el último dato GPS (solo si está fuera de línea y se conoce). */
  offlineHours: number | null
  /** Dispositivo del que sale el estado; undefined si aún no hay datos. */
  device?: DeviceStatus
}

export interface MonitorVehicle extends Vehicle {
  live: LiveStatus
}

export type StatusFilter = 'all' | 'online' | 'offline' | 'alarm' | 'moving' | 'idle' | 'parked' | 'invalid'
export type AccFilter = 'all' | 'on' | 'off'

export interface VehicleFilters {
  query: string
  status: StatusFilter
  acc: AccFilter
  /** Equipo (empresa o grupo) y todos sus descendientes; null = todos. */
  teamId: number | null
}

export interface FleetCounters {
  total: number
  online: number
  offline: number
  moving: number
  alarm: number
  idle: number
  parked: number
  invalid: number
  /** Fuera de línea con último GPS de hace `damageHours` h o más. */
  damaged: number
  onlineRate: number
  damagedRate: number
}
