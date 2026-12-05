import type { Device, DeviceStatus, Fleet, LiveStatus, MonitorVehicle, StatusMap, Team, Vehicle, VehicleState } from '../types'

type Raw = Record<string, unknown>

const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObj) : [])
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** Bit `i` de un entero sin pasar por operadores de 32 bits. */
export function bit(value: number, i: number): boolean {
  return Math.floor(Math.abs(value) / 2 ** i) % 2 === 1
}

/** Microgrados -> grados (los valores que ya vienen en grados se respetan). 0 se trata como sin dato. */
export function toDegrees(v: unknown): number | null {
  const n = num(v)
  if (n === null || n === 0) return null
  return Math.abs(n) > 360 ? n / 1e6 : n
}

// ---------- Flota ----------

export function normalizeFleet(raw: unknown): Fleet {
  const root = isObj(raw) ? raw : {}
  const teamRows = arr(root.infos).length ? arr(root.infos) : arr(root.companys)
  const teams: Team[] = []
  for (const t of teamRows) {
    const id = num(t.id)
    if (id === null) continue
    const parent = num(t.parentId ?? t.pId ?? t.pid)
    teams.push({ id, name: str(t.name ?? t.nm) || `Equipo ${id}`, parentId: parent && parent !== id ? parent : null, level: num(t.level) ?? 0 })
  }
  const byId = new Map(teams.map((t) => [t.id, t]))
  // Equipos huérfanos (padre ausente) pasan a raíz para que el árbol no los pierda.
  for (const t of teams) if (t.parentId !== null && !byId.has(t.parentId)) t.parentId = null

  const rootOf = (t: Team): Team => {
    let cur = t
    for (let i = 0; i < 20 && cur.parentId !== null; i++) cur = byId.get(cur.parentId) ?? cur
    return cur
  }

  const vehicles: Vehicle[] = []
  for (const v of arr(root.vehicles)) {
    const id = num(v.id)
    if (id === null) continue
    let teamId = num(v.pid ?? v.parentId) ?? 0
    let team = byId.get(teamId)
    if (!team) {
      // Vehículo sin equipo conocido: se agrupa en un equipo sintético para no perderlo.
      teamId = 0
      team = byId.get(0) ?? { id: 0, name: str(v.pnm) || 'Sin empresa', parentId: null, level: 0 }
      if (!byId.has(0)) {
        byId.set(0, team)
        teams.push(team)
      }
    }
    const company = rootOf(team)
    const devices: Device[] = arr(v.dl).flatMap((d) => {
      const did = str(d.id)
      if (!did) return []
      const cn = str(d.cn)
      return [{ id: did, sim: str(d.sim), model: num(d.md), channels: num(d.cc) ?? 0, channelNames: cn ? cn.split(',') : [] }]
    })
    const payEnable = v.payEnable === true || v.payEnable === 1
    const chnName = str(v.chnName)
    vehicles.push({
      id,
      plate: str(v.nm ?? v.name) || `#${id}`,
      abbr: str(v.abbr),
      teamId: team.id,
      teamName: team.name,
      companyId: company.id,
      companyName: company.name,
      groupName: company.id === team.id ? '' : team.name,
      devices,
      devIdnos: devices.map((d) => d.id),
      iconType: num(v.icon) ?? 0,
      vehicleType: num(v.vehicleType),
      usageStatus: num(v.status) ?? 0,
      serviceEnd: payEnable ? num(v.payEnd) : null,
      speedLimit: num(v.speedLimit),
      channelCount: num(v.chnCount) ?? devices.reduce((a, d) => a + d.channels, 0),
      channelNames: chnName ? chnName.split(',') : [],
      linesOperation: str(v.linesOperation),
      remark: str(v.remark),
    })
  }
  return { teams, vehicles }
}

// ---------- Estados ----------

export function normalizeStatus(raw: Raw): DeviceStatus | null {
  const id = str(raw.id)
  if (!id) return null
  const gt = str(raw.gt)
  const lat = toDegrees(raw.mlat) ?? toDegrees(raw.lat) ?? toDegrees(raw.glat)
  const lng = toDegrees(raw.mlng) ?? toDegrees(raw.lng) ?? toDegrees(raw.glng)
  const temps = [raw.t1, raw.t2, raw.t3, raw.t4].map(num).filter((n): n is number => n !== null && n !== 0)
  const lc = num(raw.lc)
  return {
    id,
    online: (num(raw.ol) ?? 0) > 0,
    gpsTime: gt ? gt.slice(0, 19) : null,
    lat: lat !== null && lng !== null ? lat : null,
    lng: lat !== null && lng !== null ? lng : null,
    speedKmh: (num(raw.sp) ?? 0) / 10,
    headingDeg: num(raw.hx) ?? 0,
    mileageKm: lc === null ? null : lc / 1000,
    altitude: num(raw.gd) ?? 0,
    s1: num(raw.s1) ?? 0,
    s2: num(raw.s2) ?? 0,
    s3: num(raw.s3) ?? 0,
    s4: num(raw.s4) ?? 0,
    parkSeconds: num(raw.pk) ?? 0,
    address: str(raw.ps).trim() || null,
    satellites: num(raw.sn),
    network: num(raw.net),
    fuel: num(raw.yl),
    temps,
    driverName: str(raw.djn).trim() || null,
  }
}

export function normalizeStatuses(raw: unknown): StatusMap {
  const out: StatusMap = {}
  const list = isObj(raw) ? arr(raw.status) : []
  for (const row of list) {
    const s = normalizeStatus(row)
    if (s) out[s.id] = s
  }
  return out
}

/** Une `next` sobre `prev` conservando lo que `next` no trae (p. ej. refresco solo GPS). */
export function mergeStatus(prev: StatusMap | undefined, next: StatusMap, gpsOnly = false): StatusMap {
  const out: StatusMap = { ...prev }
  for (const [id, s] of Object.entries(next)) {
    const old = out[id]
    out[id] = gpsOnly && old ? { ...old, online: s.online, gpsTime: s.gpsTime ?? old.gpsTime, lat: s.lat ?? old.lat, lng: s.lng ?? old.lng, speedKmh: s.speedKmh, headingDeg: s.headingDeg, s1: s.s1, s2: s.s2, s3: s.s3, s4: s.s4 } : s
  }
  return out
}

// ---------- Estado derivado ----------

export const NETWORK_LABEL: Record<number, string> = { 0: '3G', 1: 'WiFi', 2: 'Cable', 3: '4G', 4: '5G' }
export const SERVICE_GRACE_MS = 24 * 3600_000

export function parseGpsTime(gt: string | null): number | null {
  if (!gt) return null
  const t = new Date(gt.replace(' ', 'T')).getTime()
  return Number.isFinite(t) ? t : null
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ${m % 60} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}

const CARDINALS = ['Norte', 'Noreste', 'Este', 'Sureste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste']
export const headingSector = (deg: number): number => Math.floor(((((deg % 360) + 360) % 360) + 22.5) / 45) % 8
export const cardinal = (deg: number): string => CARDINALS[headingSector(deg)] ?? 'Norte'

/** Reglas de `getVehicleIcon` / `isAlarm` de CMSV6 (análisis 12, sec. 4). */
export function deriveLive(vehicle: Vehicle, statuses: StatusMap, now = Date.now()): LiveStatus {
  let device: DeviceStatus | undefined
  for (const id of vehicle.devIdnos) {
    const s = statuses[id]
    if (!s) continue
    if (!device || (s.online && !device.online) || (s.online === device.online && s.lat !== null && device.lat === null)) device = s
  }
  const empty: LiveStatus = {
    state: 'offline', online: false, gpsValid: false, still: true, acc: null, speedKmh: 0, headingDeg: 0, lat: null, lng: null, gpsTime: null,
    address: null, mileageKm: null, alarms: [], info: [], driverName: null, offlineHours: null,
  }
  if (!device) return empty

  const online = device.online
  const gpsValid = bit(device.s1, 0) && device.lat !== null
  const acc = bit(device.s1, 1)
  const expired = vehicle.serviceEnd !== null && vehicle.serviceEnd + SERVICE_GRACE_MS < now
  const disabled = vehicle.usageStatus === 2
  const alarms: string[] = []
  if (online) {
    if (bit(device.s1, 14)) alarms.push('Exceso de velocidad')
    if (bit(device.s1, 18)) alarms.push('Sobrecarga')
    if (expired) alarms.push('Servicio vencido')
    if (disabled) alarms.push('Vehículo inhabilitado')
  }
  const still = device.speedKmh <= 0 || bit(device.s1, 13)
  let state: VehicleState
  if (!online) state = 'offline'
  else if (!gpsValid) state = 'invalid'
  else if (alarms.length > 0) state = 'alarm'
  else if (!still) state = 'moving'
  else state = acc ? 'idle' : 'parked'

  const info: string[] = []
  if (online) {
    info.push(acc ? 'ACC encendido' : 'ACC apagado')
    if (device.network !== null && NETWORK_LABEL[device.network]) info.push(`Red ${NETWORK_LABEL[device.network]}`)
    if (still && device.parkSeconds >= 180) info.push(`Parqueado ${formatDuration(device.parkSeconds)}`)
    if (!gpsValid) info.push('Sin GPS válido')
  }
  const last = parseGpsTime(device.gpsTime)
  return {
    state, online, gpsValid, still, acc: online ? acc : null, speedKmh: device.speedKmh, headingDeg: device.headingDeg,
    lat: device.lat, lng: device.lng, gpsTime: device.gpsTime, address: device.address, mileageKm: device.mileageKm,
    alarms, info, driverName: device.driverName, device,
    offlineHours: !online && last !== null ? Math.max(0, (now - last) / 3600_000) : null,
  }
}

export function toMonitorVehicles(fleet: Fleet | undefined, statuses: StatusMap | undefined, now = Date.now()): MonitorVehicle[] {
  if (!fleet) return []
  const map = statuses ?? {}
  return fleet.vehicles.map((v) => ({ ...v, live: deriveLive(v, map, now) }))
}

// ---------- Presentación ----------

export const STATE_LABEL: Record<VehicleState, string> = {
  offline: 'Fuera de línea',
  invalid: 'Sin GPS válido',
  alarm: 'Con alarma',
  moving: 'En movimiento',
  idle: 'Detenido con ACC',
  parked: 'Parqueado',
}

export const displayName = (v: Pick<Vehicle, 'plate' | 'abbr'>): string => v.abbr || v.plate

export const formatSpeed = (kmh: number): string => `${kmh.toFixed(kmh < 10 && kmh > 0 ? 1 : 0)} km/h`
export const formatCoords = (lat: number | null, lng: number | null): string => (lat === null || lng === null ? '' : `${lat.toFixed(6)}, ${lng.toFixed(6)}`)
export const formatKm = (km: number | null): string => (km === null ? '' : km.toLocaleString('es-CO', { maximumFractionDigits: 1 }))
