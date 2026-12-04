import L from 'leaflet'
import { STATE_LABEL, displayName, formatSpeed, headingSector } from '../data/normalize'
import { glyphSvg } from '../fleet/glyph'
import type { MonitorVehicle, VehicleState } from '../types'

const iconCache = new Map<string, L.DivIcon>()

/** Clave que cambia solo cuando el marcador debe repintarse (estado, sector de rumbo, selección). */
export function iconKey(v: MonitorVehicle, selected: boolean): string {
  return `${v.live.state}|${v.live.state === 'moving' ? headingSector(v.live.headingDeg) : 0}|${selected ? 1 : 0}`
}

export function vehicleIcon(v: MonitorVehicle, selected: boolean): L.DivIcon {
  const key = iconKey(v, selected)
  let icon = iconCache.get(key)
  if (!icon) {
    const heading = v.live.state === 'moving' ? headingSector(v.live.headingDeg) * 45 : 0
    const size = selected ? 32 : 26
    icon = L.divIcon({
      className: 'dvr-marker',
      html: glyphSvg(v.live.state, { size, heading, selected }),
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    })
    iconCache.set(key, icon)
  }
  return icon
}

/** Texto accesible del marcador (placa, estado y velocidad). */
export function markerLabel(v: MonitorVehicle): string {
  const speed = v.live.state === 'moving' ? `, ${formatSpeed(v.live.speedKmh)}` : ''
  return `${displayName(v)}: ${STATE_LABEL[v.live.state]}${speed}`
}

export type TaggedMarker = L.Marker & { options: L.MarkerOptions & { vstate?: VehicleState } }

/** Icono del grupo: el número y, si algún vehículo tiene alarma, la cantidad con triángulo. */
export function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const children = cluster.getAllChildMarkers() as TaggedMarker[]
  const alarms = children.filter((m) => m.options.vstate === 'alarm').length
  const n = children.length
  const size = n >= 100 ? 48 : n >= 10 ? 42 : 36
  const alarmBadge = alarms > 0 ? `<span class="dvr-cluster-alarm">▲ ${alarms}</span>` : ''
  return L.divIcon({
    className: 'dvr-cluster',
    html: `<div class="dvr-cluster-body" role="img" aria-label="${n} vehículos${alarms ? `, ${alarms} con alarma` : ''}"><strong>${n}</strong>${alarmBadge}</div>`,
    iconSize: [size, size],
  })
}
