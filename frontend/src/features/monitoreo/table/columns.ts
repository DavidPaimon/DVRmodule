import { STATE_LABEL, cardinal, displayName, formatCoords, formatKm } from '../data/normalize'
import type { MonitorVehicle } from '../types'

/** Columnas de la tabla de estados (`monitorStatus`, análisis 12, 3.1), en el orden de CMSV6. */
export interface StatusColumnDef {
  id: string
  header: string
  /** Texto plano (también para exportar). */
  text: (v: MonitorVehicle) => string
  /** Valor de orden; si falta, la columna no ordena. */
  sort?: (v: MonitorVehicle) => string | number
  defaultVisible: boolean
}

const speedText = (v: MonitorVehicle) => (v.live.online && v.live.gpsValid ? `${v.live.speedKmh.toFixed(1)} km/h (${cardinal(v.live.headingDeg)})` : v.live.online ? `${v.live.speedKmh.toFixed(1)} km/h` : '')

export const STATUS_COLUMNS: StatusColumnDef[] = [
  { id: 'idno', header: 'Placa', text: displayName, sort: (v) => displayName(v), defaultVisible: true },
  { id: 'state', header: 'Estado', text: (v) => STATE_LABEL[v.live.state], sort: (v) => STATE_LABEL[v.live.state], defaultVisible: true },
  { id: 'parentCompany', header: 'Empresa', text: (v) => v.companyName, sort: (v) => v.companyName, defaultVisible: true },
  { id: 'company', header: 'Grupo', text: (v) => v.groupName, sort: (v) => v.groupName, defaultVisible: true },
  { id: 'lineOperation', header: 'Líneas en funcionamiento', text: (v) => v.linesOperation, defaultVisible: false },
  { id: 'gpsTime', header: 'Hora GPS', text: (v) => v.live.gpsTime ?? '', sort: (v) => v.live.gpsTime ?? '', defaultVisible: true },
  { id: 'positionRaw', header: 'Latitud, longitud', text: (v) => formatCoords(v.live.lat, v.live.lng), defaultVisible: false },
  {
    id: 'position', header: 'Posición',
    text: (v) => (!v.live.gpsValid ? (v.live.online ? 'GPS no válido' : formatCoords(v.live.lat, v.live.lng)) : v.live.address ?? formatCoords(v.live.lat, v.live.lng)),
    defaultVisible: true,
  },
  { id: 'speed', header: 'Velocidad', text: speedText, sort: (v) => (v.live.online ? v.live.speedKmh : -1), defaultVisible: true },
  { id: 'alarm', header: 'Alarmas de estado', text: (v) => v.live.alarms.join(', '), sort: (v) => v.live.alarms.length, defaultVisible: true },
  { id: 'normal', header: 'Otros estados', text: (v) => v.live.info.join(', '), defaultVisible: false },
  { id: 'acc', header: 'ACC', text: (v) => (v.live.acc === null ? '' : v.live.acc ? 'Encendido' : 'Apagado'), sort: (v) => (v.live.acc === null ? -1 : v.live.acc ? 1 : 0), defaultVisible: false },
  { id: 'liCheng', header: 'Distancia (km)', text: (v) => formatKm(v.live.mileageKm), sort: (v) => v.live.mileageKm ?? -1, defaultVisible: false },
  { id: 'driver', header: 'Conductor', text: (v) => v.live.driverName ?? '', sort: (v) => v.live.driverName ?? '', defaultVisible: false },
  { id: 'expiration', header: 'Servicio hasta', text: (v) => (v.serviceEnd ? new Date(v.serviceEnd).toLocaleDateString('es-CO') : ''), sort: (v) => v.serviceEnd ?? 0, defaultVisible: false },
]

const KEY = 'dvr.monitoreo.columns'

export function loadVisibleColumns(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown
    if (Array.isArray(saved)) {
      const ids = saved.filter((x): x is string => typeof x === 'string' && STATUS_COLUMNS.some((c) => c.id === x))
      if (ids.length > 0) return ids
    }
  } catch {
    // Sin preferencia guardada.
  }
  return STATUS_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.id)
}

export function saveVisibleColumns(ids: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // Preferencia opcional.
  }
}

const BOM = String.fromCharCode(0xfeff)

/** CSV con BOM (Excel lo abre con acentos) y comillas escapadas. */
export function toCsv(rows: MonitorVehicle[], columns: StatusColumnDef[]): string {
  const cell = (s: string) => `"${s.replace(/"/g, '""')}"`
  const lines = [columns.map((c) => cell(c.header)).join(','), ...rows.map((v) => columns.map((c) => cell(c.text(v))).join(','))]
  return `${BOM}${lines.join('\r\n')}`
}
