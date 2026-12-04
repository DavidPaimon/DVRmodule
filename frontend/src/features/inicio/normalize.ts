import { alarmName } from '../aimonitor/alarmCatalog'

/** Normalizadores del tablero. La forma de cada respuesta se infirió del código de CMSV6 (análisis 16): todo tolera nulos y campos ausentes. */
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : d
}
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const rec = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {})

const p2 = (n: number) => String(n).padStart(2, '0')
/** Etiqueta `dd/mm` para un eje de fechas (epoch ms, texto `yyyy-MM-dd…` o ya formateado). */
export function dayLabel(v: unknown): string {
  if (typeof v === 'number' && Number.isFinite(v)) {
    const d = new Date(v < 1e11 ? v * 1000 : v)
    return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`
  }
  if (typeof v === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
    if (m) return `${m[3]}/${m[2]}`
    return v
  }
  return ''
}

// ---------- Panel de control diario ----------

export interface BoardSummary {
  vehicles: number
  online: number
  /** Kilometraje promedio (km/día). */
  mileage: number
  /** Horas promedio de conducción por día. */
  workHours: number
  companies: number
  drivers: number
  todayOnline: number
  alarmVehicles: number
}

export function normalizeSummary(raw: unknown): BoardSummary {
  const i = rec(rec(raw).infos)
  return {
    vehicles: num(i.vehiCount), online: num(i.onlineVehiCount), mileage: num(i.licheng), workHours: num(i.workTime) / 3600,
    companies: num(i.companyCount), drivers: num(i.driverCount), todayOnline: num(i.todayOnlineVehiCount), alarmVehicles: num(i.alarmVehiCount),
  }
}

export interface Point {
  label: string
  value: number
}

export interface BasicPanel {
  /** Normal · Reparación · Inhabilitado · Atrasos (o Normal · Interrupción · Servicio vencido con `isRunStop`). */
  status: Array<{ label: string; value: number }>
  onlineTrend: Point[]
  alarmTrend: Point[]
  /** Los 8 tipos fijos de la distribución de alarmas. */
  alarmDistribution: Array<{ label: string; value: number }>
}

export const OPERATION_LABELS = ['Normal', 'En reparación', 'Inhabilitado', 'Con atrasos']
export const RUNSTOP_LABELS = ['Normal', 'Interrupción', 'Servicio vencido']
export const DISTRIBUTION_TYPES: Array<[number, string]> = [
  [11, 'Exceso de velocidad'], [49, 'Conducción con fatiga'], [300, 'Exceso de velocidad en zona (plataforma)'], [303, 'Desvío de ruta (plataforma)'],
  [136, 'Desplazamiento sin conexión (plataforma)'], [151, 'Operación en la madrugada (plataforma)'], [309, 'Exceso de velocidad en ruta'], [310, 'Velocidad baja en ruta'],
]

export function normalizeBasicPanel(raw: unknown): BasicPanel {
  const r = rec(raw)
  const i = rec(r.infos)
  const isRunStop = num(r.isRunStop) === 1
  const status = isRunStop
    ? [num(r.normalVehi), num(r.stopVehi), num(r.payEndVehi)].map((value, k) => ({ label: RUNSTOP_LABELS[k]!, value }))
    : arr(i.vehiStatus).slice(0, 4).map((v, k) => ({ label: OPERATION_LABELS[k]!, value: num(v) }))
  const trend = (list: unknown, key: string): Point[] => arr(list).map((x) => ({ label: dayLabel(rec(x).gpsDate), value: num(rec(x)[key]) }))
  return {
    status,
    onlineTrend: trend(i.vehicleOnlineConditions, 'count'),
    alarmTrend: trend(i.alarmThrends, 'totalAlarmCount'),
    alarmDistribution: DISTRIBUTION_TYPES.map(([, label], k) => ({ label, value: num(arr(i.alarmCount)[k]) })),
  }
}

/** Lista de ranking: `[{<labelKey>, <valueKey>}]` → barras. */
export function normalizeTop(list: unknown, labelKey: string, valueKey: string, divisor = 1): Point[] {
  return arr(list).filter(isRecord).map((x) => ({ label: String(x[labelKey] ?? '—') || '—', value: num(x[valueKey]) / divisor }))
}

// ---------- Panel de AI ----------

export interface InstrumentPanel {
  adas: number
  dsm: number
  bsd: number
  fierce: number
  gnss: number
  smart: number
  drivers: number
  expiry: number
  handleRate: number
  unhandled: number
  vehicles: number
  /** Suma de las 6 categorías. */
  total: number
}

export function normalizeInstrument(raw: unknown): InstrumentPanel {
  const i = rec(rec(raw).info)
  const p: InstrumentPanel = {
    adas: num(i.adasCount), dsm: num(i.dsmCount), bsd: num(i.bsdCount), fierce: num(i.fdCount), gnss: num(i.spCount), smart: num(i.idcount),
    drivers: num(i.driverCount), expiry: num(i.expiryCount), handleRate: num(i.handleRate), unhandled: num(i.unHandleCount), vehicles: num(i.vehiCount), total: 0,
  }
  p.total = p.adas + p.dsm + p.bsd + p.fierce + p.gnss + p.smart
  return p
}

export interface AlarmTrend {
  days: string[]
  /** Hasta 4 tipos con más alarmas + «Otros»; valores = alarmas por 100 km. */
  series: Array<{ label: string; values: number[] }>
  /** Reparto acumulado (alarmas por 100 km, sumadas por tipo). */
  distribution: Array<{ label: string; value: number }>
}

/** Alarmas por 100 km = 100 × cantidad / kilometraje (0 si no hubo kilometraje). */
export const per100Km = (count: number, km: number): number => (km > 0 ? (100 * count) / km : 0)

export function normalizeAlarmTrend(raw: unknown): AlarmTrend {
  const r = rec(raw)
  const days = arr(r.interValDate).map(dayLabel)
  const chart = arr(r.chartsData)
  const perDay: Array<Record<number, number>> = days.map((_, d) => {
    const row = rec(arr(chart[d])[0])
    const km = num(row.licheng)
    const out: Record<number, number> = {}
    for (const [k, v] of Object.entries(row)) {
      const m = /^arm(\d+)_count$/.exec(k)
      if (m) out[Number(m[1])] = per100Km(num(v), km)
    }
    return out
  })
  const totals = new Map<number, number>()
  for (const d of perDay) for (const [id, v] of Object.entries(d)) totals.set(Number(id), (totals.get(Number(id)) ?? 0) + v)
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1])
  const top = ranked.slice(0, 4).map(([id]) => id)
  const series = top.map((id) => ({ label: alarmName(id), values: perDay.map((d) => d[id] ?? 0) }))
  if (ranked.length > 4) series.push({ label: 'Otros', values: perDay.map((d) => Object.entries(d).filter(([id]) => !top.includes(Number(id))).reduce((a, [, v]) => a + v, 0)) })
  const distribution = ranked.slice(0, 5).map(([id, value]) => ({ label: alarmName(id), value }))
  const rest = ranked.slice(5).reduce((a, [, v]) => a + v, 0)
  if (rest > 0) distribution.push({ label: 'Otros', value: rest })
  return { days, series, distribution }
}

export interface HandleRatePoint {
  day: string
  alarms: number
  handled: number
  normal: number
  timeout: number
  unhandled: number
  rate: number
}

export function normalizeHandleRate(raw: unknown): HandleRatePoint[] {
  const data = rec(rec(raw).chartsData)
  return Object.keys(data).sort().map((k) => {
    const v = rec(data[k])
    return { day: dayLabel(k), alarms: num(v.alarmCount), handled: num(v.alarmHandle), normal: num(v.alarmNormalHandle), timeout: num(v.alarmTimeOutHandle), unhandled: num(v.unHandleCount), rate: num(v.alarmHandleRate) }
  })
}

// ---------- Panel de datos y supervisión ----------

export interface DataBoard {
  vehicles: number
  online: number
  users: number
  onlineUsers: number
  devices: number
  gpsError: number
}

export function normalizeDataBoard(raw: unknown): DataBoard {
  const i = rec(rec(raw).infos)
  return { online: num(i.count), vehicles: num(i.vehiCount), onlineUsers: num(i.onlineUsers), users: num(i.users), devices: num(i.devices), gpsError: num(i.gpsError) }
}

export function normalizeOnlineWindow(raw: unknown): { online: number; total: number } {
  const i = rec(rec(raw).info)
  return { online: num(i.count), total: num(i.vehiCount) }
}

export interface SupervisionCompany {
  name: string
  region: string
  vehicles: number
  online: number
  passenger: number
  danger: number
  freight: number
  other: number
  alarms: Record<number, number>
  handled: Record<number, number>
}

export interface SupervisionBoard {
  companies: SupervisionCompany[]
  totalCompanies: number
  lowerPlatform: number
  isAdmin: boolean
}

/** `"id_n,id_n"` → `{id: n}`. */
export function parsePairs(s: unknown): Record<number, number> {
  const out: Record<number, number> = {}
  if (typeof s !== 'string') return out
  for (const part of s.split(',')) {
    const [id, n] = part.split('_')
    const k = Number(id)
    if (Number.isFinite(k) && id !== '') out[k] = (out[k] ?? 0) + num(n)
  }
  return out
}

export function normalizeSupervision(raw: unknown): SupervisionBoard {
  const r = rec(raw)
  const companies: SupervisionCompany[] = []
  for (const reg of arr(r.info)) {
    const region = String(rec(reg).rn ?? '')
    for (const c of arr(rec(reg).coms)) {
      const x = rec(c)
      companies.push({ name: String(x.cn ?? ''), region, vehicles: num(x.vehSum), online: num(x.vehOl), passenger: num(x.vehPt), danger: num(x.vehDt), freight: num(x.vehFt), other: num(x.vehOt), alarms: parsePairs(x.alarm), handled: parsePairs(x.alarmHandle) })
    }
  }
  return { companies, totalCompanies: num(r.totalCompany, companies.length), lowerPlatform: num(r.lowerPlatformTotal), isAdmin: num(rec(r).isAdmin) === 1 || r.isAdmin === true }
}

/** Ids de alarma «clave» configurados en el servidor (`info.dataValue`, texto separado por comas). Vacío = todos. */
export function parseKeyAlarms(raw: unknown): number[] {
  const v = rec(rec(raw).info).dataValue
  return typeof v === 'string' ? v.split(',').map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x > 0) : []
}

export interface RegionStat {
  region: string
  vehicles: number
  online: number
  rate: number
  keyAlarms: number
}

export function sumAlarms(map: Record<number, number>, keys: readonly number[]): number {
  return Object.entries(map).reduce((a, [id, n]) => (keys.length === 0 || keys.includes(Number(id)) ? a + n : a), 0)
}

export function regionStats(b: SupervisionBoard, keys: readonly number[]): RegionStat[] {
  const by = new Map<string, RegionStat>()
  for (const c of b.companies) {
    const s = by.get(c.region) ?? { region: c.region || 'Sin región', vehicles: 0, online: 0, rate: 0, keyAlarms: 0 }
    s.vehicles += c.vehicles
    s.online += c.online
    s.keyAlarms += sumAlarms(c.alarms, keys)
    by.set(c.region, s)
  }
  return [...by.values()].map((s) => ({ ...s, rate: s.vehicles > 0 ? (s.online / s.vehicles) * 100 : 0 }))
}
