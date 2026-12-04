import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import '../../monitoreo/map/map.css'
import './trackmap.css'
import { availableLayers } from '../../monitoreo/map/layers'
import { clusterIcon, markerLabel, vehicleIcon } from '../../monitoreo/map/markers'
import type { MonitorVehicle } from '../../monitoreo/types'

export type LatLngTuple = [number, number]

export interface TrackLine {
  id: string
  points: LatLngTuple[]
}

export interface TrackMapHandle {
  fitAll: () => void
  centerOn: (id: number) => void
  invalidateSize: () => void
}

export interface TrackMapProps {
  /** Vehículos con marcador (los que no tienen posición se ignoran). */
  vehicles?: MonitorVehicle[]
  selectedId?: number | null
  onSelect?: (vehicle: MonitorVehicle) => void
  /** Polilíneas (rastro o recorrido). */
  lines?: TrackLine[]
  /** Marcadores «Inicio» y «Fin» (recorridos). */
  endpoints?: { start: LatLngTuple | null; end: LatLngTuple | null }
  /** Recentra el mapa en cada actualización de los vehículos (rastro en vivo). */
  followLast?: boolean
  label: string
  className?: string
}

const DEFAULT_VIEW = { lat: 4.6, lng: -74.1, zoom: 6 }
const hasPos = (v: MonitorVehicle) => v.live.lat !== null && v.live.lng !== null && v.live.gpsValid

const pin = (text: string, end: boolean) => L.divIcon({ className: '', html: `<span class="dvr-pin${end ? ' dvr-pin-end' : ''}">${text}</span>`, iconSize: [0, 0], iconAnchor: [0, 12] })

/** Mapa pequeño y autónomo (una instancia por ventana) con marcadores agrupados, rastros y extremos de recorrido. */
export const TrackMap = forwardRef<TrackMapHandle, TrackMapProps>(function TrackMap(
  { vehicles = [], selectedId = null, onSelect, lines = [], endpoints, followLast = false, label, className },
  ref,
) {
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const cluster = useRef<L.MarkerClusterGroup | null>(null)
  const overlay = useRef<L.LayerGroup | null>(null)
  const markers = useRef(new Map<number, L.Marker>())
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const vehiclesRef = useRef(vehicles)
  vehiclesRef.current = vehicles
  const fittedOnce = useRef(false)

  const fitAll = () => {
    const m = map.current
    if (!m) return
    const pts: L.LatLngExpression[] = []
    vehiclesRef.current.filter(hasPos).forEach((v) => pts.push([v.live.lat!, v.live.lng!]))
    overlay.current?.eachLayer((l) => {
      if (l instanceof L.Polyline) l.getLatLngs().flat(2).forEach((p) => pts.push(p as L.LatLng))
    })
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 17 })
  }

  useImperativeHandle(ref, () => ({
    fitAll,
    centerOn: (id) => {
      const mk = markers.current.get(id)
      if (!mk || !map.current) return
      map.current.setView(mk.getLatLng(), Math.max(map.current.getZoom(), 15))
    },
    invalidateSize: () => map.current?.invalidateSize(),
  }))

  useEffect(() => {
    if (!host.current) return
    const m = L.map(host.current, { zoomControl: true, attributionControl: true }).setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom)
    const base = availableLayers({ google: false })[0]
    if (base) L.tileLayer(base.url, { attribution: base.attribution, maxZoom: base.maxZoom }).addTo(m)
    cluster.current = L.markerClusterGroup({ iconCreateFunction: clusterIcon, showCoverageOnHover: false, maxClusterRadius: 50, disableClusteringAtZoom: 16, chunkedLoading: true }).addTo(m)
    overlay.current = L.layerGroup().addTo(m)
    map.current = m
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => m.invalidateSize())
    ro?.observe(host.current)
    const markerMap = markers.current
    return () => {
      ro?.disconnect()
      m.remove()
      map.current = null
      cluster.current = null
      overlay.current = null
      markerMap.clear()
      fittedOnce.current = false
    }
  }, [])

  // Marcadores: diferencial por id.
  useEffect(() => {
    const group = cluster.current
    if (!group) return
    const alive = new Set<number>()
    for (const v of vehicles) {
      if (!hasPos(v)) continue
      alive.add(v.id)
      const latlng: L.LatLngExpression = [v.live.lat!, v.live.lng!]
      let mk = markers.current.get(v.id)
      if (!mk) {
        mk = L.marker(latlng, { icon: vehicleIcon(v, v.id === selectedId), title: markerLabel(v), keyboard: true })
        mk.on('click', () => {
          const cur = vehiclesRef.current.find((x) => x.id === v.id)
          if (cur) onSelectRef.current?.(cur)
        })
        markers.current.set(v.id, mk)
        group.addLayer(mk)
      } else {
        mk.setLatLng(latlng)
        mk.setIcon(vehicleIcon(v, v.id === selectedId))
        mk.options.title = markerLabel(v)
      }
    }
    for (const [id, mk] of markers.current) {
      if (!alive.has(id)) {
        group.removeLayer(mk)
        markers.current.delete(id)
      }
    }
    const m = map.current
    if (!m || alive.size === 0) return
    if (!fittedOnce.current) {
      fittedOnce.current = true
      fitAll()
    } else if (followLast && selectedId !== null) {
      const sel = markers.current.get(selectedId)
      if (sel) m.panTo(sel.getLatLng())
    }
  }, [vehicles, selectedId, followLast])

  // Líneas y extremos.
  useEffect(() => {
    const layer = overlay.current
    if (!layer) return
    layer.clearLayers()
    for (const line of lines) if (line.points.length > 1) L.polyline(line.points, { className: 'dvr-trail', interactive: false }).addTo(layer)
    if (endpoints?.start) L.marker(endpoints.start, { icon: pin('Inicio', false), title: 'Inicio del recorrido', keyboard: false }).addTo(layer)
    if (endpoints?.end) L.marker(endpoints.end, { icon: pin('Fin', true), title: 'Fin del recorrido', keyboard: false }).addTo(layer)
    if (!fittedOnce.current && lines.some((l) => l.points.length > 0)) {
      fittedOnce.current = true
      fitAll()
    }
  }, [lines, endpoints])

  return <div ref={host} role="region" aria-label={label} className={className ?? 'h-full w-full'} />
})
