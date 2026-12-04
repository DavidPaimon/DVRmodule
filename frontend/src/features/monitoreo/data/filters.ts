import { normalize } from '../../../shared/lib/normalize'
import type { FleetCounters, MonitorVehicle, Team, VehicleFilters } from '../types'

export const DEFAULT_FILTERS: VehicleFilters = { query: '', status: 'all', acc: 'all', teamId: null }

export const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'online', label: 'En línea' },
  { value: 'offline', label: 'Fuera de línea' },
  { value: 'alarm', label: 'Con alarma' },
  { value: 'moving', label: 'En movimiento' },
  { value: 'idle', label: 'Detenido con ACC encendido' },
  { value: 'parked', label: 'Parqueado (ACC apagado)' },
  { value: 'invalid', label: 'Sin GPS válido' },
] as const

export const ACC_FILTER_OPTIONS = [
  { value: 'all', label: 'ACC: todos' },
  { value: 'on', label: 'ACC encendido' },
  { value: 'off', label: 'ACC apagado' },
] as const

export const isFiltering = (f: VehicleFilters): boolean => f.query.trim() !== '' || f.status !== 'all' || f.acc !== 'all' || f.teamId !== null

/** Ids de un equipo y de todos sus descendientes. */
export function teamWithDescendants(teams: Team[], id: number): Set<number> {
  const out = new Set<number>([id])
  let grew = true
  while (grew) {
    grew = false
    for (const t of teams) {
      if (t.parentId !== null && out.has(t.parentId) && !out.has(t.id)) {
        out.add(t.id)
        grew = true
      }
    }
  }
  return out
}

/** Texto en el que busca el buscador: placa, abreviatura, empresa/grupo, dispositivos, SIM y conductor. */
export function searchText(v: MonitorVehicle): string {
  return normalize([v.plate, v.abbr, v.companyName, v.teamName, v.live.driverName ?? '', ...v.devices.flatMap((d) => [d.id, d.sim])].join(' '))
}

export function matchesStatus(v: MonitorVehicle, status: VehicleFilters['status']): boolean {
  const l = v.live
  switch (status) {
    case 'all': return true
    case 'online': return l.online
    case 'offline': return !l.online
    case 'alarm': return l.online && l.alarms.length > 0
    case 'moving': return l.online && l.gpsValid && !l.still
    case 'idle': return l.online && l.gpsValid && l.still && l.acc === true
    case 'parked': return l.online && l.gpsValid && l.still && l.acc === false
    case 'invalid': return l.online && !l.gpsValid
  }
}

export function filterVehicles(vehicles: MonitorVehicle[], f: VehicleFilters, teams: Team[]): MonitorVehicle[] {
  if (!isFiltering(f)) return vehicles
  const q = normalize(f.query)
  const teamSet = f.teamId === null ? null : teamWithDescendants(teams, f.teamId)
  return vehicles.filter((v) => {
    if (teamSet && !teamSet.has(v.teamId)) return false
    if (!matchesStatus(v, f.status)) return false
    if (f.acc === 'on' && v.live.acc !== true) return false
    if (f.acc === 'off' && v.live.acc !== false) return false
    return !q || searchText(v).includes(q)
  })
}

/** Contadores del pie de CMSV6 (análisis 12, 3.3). `damageHours`: horas sin GPS para contar como dañado. */
export function computeCounters(vehicles: MonitorVehicle[], damageHours = 72): FleetCounters {
  const c: FleetCounters = { total: vehicles.length, online: 0, offline: 0, moving: 0, alarm: 0, idle: 0, parked: 0, invalid: 0, damaged: 0, onlineRate: 0, damagedRate: 0 }
  for (const v of vehicles) {
    const l = v.live
    if (!l.online) {
      c.offline++
      if (l.offlineHours !== null && l.offlineHours >= damageHours) c.damaged++
      continue
    }
    c.online++
    if (!l.gpsValid) c.invalid++
    else {
      if (!l.still) c.moving++
      else if (l.acc) c.idle++
      else c.parked++
    }
    if (l.alarms.length > 0) c.alarm++
  }
  c.onlineRate = c.total ? (c.online / c.total) * 100 : 0
  c.damagedRate = c.total ? (c.damaged / c.total) * 100 : 0
  return c
}

/** En línea primero y luego por nombre (evita saltos al refrescar). */
export function compareVehicles(a: MonitorVehicle, b: MonitorVehicle): number {
  if (a.live.online !== b.live.online) return a.live.online ? -1 : 1
  return a.plate.localeCompare(b.plate, 'es', { numeric: true, sensitivity: 'base' })
}
