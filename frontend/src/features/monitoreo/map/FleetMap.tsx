import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import './map.css'
import { Layers, LocateFixed, Maximize2, Navigation, Shapes } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { STATE_LABEL } from '../data/normalize'
import { StateGlyph } from '../fleet/StateGlyph'
import type { MonitorVehicle, VehicleState } from '../types'
import { availableLayers, type MapLayerDef } from './layers'
import { clusterIcon, iconKey, markerLabel, vehicleIcon, type TaggedMarker } from './markers'

export interface FleetMapHandle {
  /** Encuadra todos los vehículos con posición. */
  fitAll: () => void
  /** Centra y acerca el mapa en un vehículo. */
  centerOn: (id: number) => void
  /** Recalcula el tamaño tras cambios de layout (paneles que se abren o cierran). */
  invalidateSize: () => void
}

export interface FleetMapProps {
  vehicles: MonitorVehicle[]
  selectedId?: number | null
  onSelect?: (vehicle: MonitorVehicle) => void
  /** Vehículo seguido: el mapa lo mantiene centrado mientras se mueve. */
  followId?: number | null
  /** Se llama con null cuando el usuario arrastra el mapa (deja de seguir) o apaga el seguimiento. */
  onFollowChange?: (id: number | null) => void
  /** Capas base disponibles (por defecto `availableLayers()`). */
  layers?: MapLayerDef[]
  /** Centro/zoom antes de que haya datos (por defecto Colombia). */
  initialView?: { lat: number; lng: number; zoom: number }
  /** Al cambiar `selectedId` el mapa se centra en el vehículo (por defecto sí). */
  centerOnSelect?: boolean
  /** Controles superpuestos propios (p. ej. de otras features), arriba a la izquierda. */
  topLeft?: ReactNode
  className?: string
}

const PREF_KEY = 'dvr.monitoreo.map'
const DEFAULT_VIEW = { lat: 4.6, lng: -74.1, zoom: 6 }
const CLUSTER_OFF_ZOOM = 16
const LEGEND: VehicleState[] = ['moving', 'idle', 'parked', 'alarm', 'invalid', 'offline']

function readPrefs(): { layer?: string; cluster?: boolean } {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as { layer?: string; cluster?: boolean }
  } catch {
    return {}
  }
}
function writePrefs(p: { layer: string; cluster: boolean }) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p))
  } catch {
    // Preferencia opcional.
  }
}

const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const ctrl = 'flex h-11 w-11 items-center justify-center rounded border border-line bg-surface text-fg shadow-pop hover:bg-subtle disabled:opacity-50'

/** Mapa de flota (Leaflet + OSM) con agrupación de marcadores, seguimiento, centrado y capas. */
export const FleetMap = forwardRef<FleetMapHandle, FleetMapProps>(function FleetMap(
  { vehicles, selectedId = null, onSelect, followId = null, onFollowChange, layers: layersProp, initialView = DEFAULT_VIEW, centerOnSelect = true, topLeft, className },
  ref,
) {
  const layers = useMemo(() => layersProp ?? availableLayers(), [layersProp])
  const prefs = useMemo(readPrefs, [])
  const [layerId, setLayerId] = useState(() => (layers.some((l) => l.id === prefs.layer) ? (prefs.layer as string) : layers[0]?.id ?? 'osm'))
  const [cluster, setCluster] = useState(prefs.cluster ?? true)
  const [layersOpen, setLayersOpen] = useState(false)

  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const tile = useRef<L.TileLayer | null>(null)
  const group = useRef<L.MarkerClusterGroup | L.LayerGroup | null>(null)
  const markers = useRef(new Map<number, TaggedMarker>())
  const keys = useRef(new Map<number, string>())
  const fitted = useRef(false)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onFollowRef = useRef(onFollowChange)
  onFollowRef.current = onFollowChange
  const byId = useRef(new Map<number, MonitorVehicle>())

  const withPosition = useMemo(() => vehicles.filter((v) => v.live.lat !== null && v.live.lng !== null), [vehicles])
  byId.current = new Map(vehicles.map((v) => [v.id, v]))

  const fitAll = () => {
    const m = map.current
    if (!m || withPosition.length === 0) return
    const bounds = L.latLngBounds(withPosition.map((v) => [v.live.lat as number, v.live.lng as number] as L.LatLngTuple))
    m.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: !reduceMotion() })
  }
  const centerOn = (id: number) => {
    const m = map.current
    const v = byId.current.get(id)
    if (!m || !v || v.live.lat === null || v.live.lng === null) return
    const to: L.LatLngTuple = [v.live.lat, v.live.lng]
    const zoom = Math.max(m.getZoom(), CLUSTER_OFF_ZOOM)
    if (reduceMotion()) m.setView(to, zoom, { animate: false })
    else m.flyTo(to, zoom, { duration: 0.6 })
  }
  useImperativeHandle(ref, () => ({ fitAll, centerOn, invalidateSize: () => map.current?.invalidateSize() }))

  // Mapa: se crea una vez.
  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { center: [initialView.lat, initialView.lng], zoom: initialView.zoom, zoomControl: false, attributionControl: true, minZoom: 3 })
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(m)
    m.on('dragstart', () => onFollowRef.current?.(null))
    map.current = m
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => m.invalidateSize()) : null
    ro?.observe(el.current)
    const live = markers.current
    const keyMap = keys.current
    return () => {
      ro?.disconnect()
      m.remove()
      map.current = null
      tile.current = null
      group.current = null
      live.clear()
      keyMap.clear()
      fitted.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Capa base.
  useEffect(() => {
    const m = map.current
    const def = layers.find((l) => l.id === layerId) ?? layers[0]
    if (!m || !def) return
    tile.current?.remove()
    tile.current = L.tileLayer(def.url, { attribution: def.attribution, subdomains: def.subdomains ?? 'abc', maxZoom: def.maxZoom, crossOrigin: true }).addTo(m)
  }, [layerId, layers])

  // Grupo de marcadores (con o sin clustering).
  useEffect(() => {
    const m = map.current
    if (!m) return
    const g = cluster
      ? L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 50, disableClusteringAtZoom: CLUSTER_OFF_ZOOM, showCoverageOnHover: false, iconCreateFunction: clusterIcon })
      : L.layerGroup()
    m.addLayer(g)
    group.current = g
    const all = [...markers.current.values()]
    if (all.length) {
      if (typeof (g as L.MarkerClusterGroup).addLayers === 'function') (g as L.MarkerClusterGroup).addLayers(all)
      else all.forEach((x) => g.addLayer(x))
    }
    return () => {
      m.removeLayer(g)
      group.current = null
    }
  }, [cluster])

  // Sincroniza marcadores con los vehículos (solo toca lo que cambió).
  useEffect(() => {
    const g = group.current
    if (!g) return
    const live = markers.current
    const seen = new Set<number>()
    const add: TaggedMarker[] = []
    let stateChanged = false
    for (const v of withPosition) {
      seen.add(v.id)
      const ll = L.latLng(v.live.lat as number, v.live.lng as number)
      const sel = v.id === selectedId
      const key = iconKey(v, sel)
      const label = markerLabel(v)
      let mk = live.get(v.id)
      if (!mk) {
        mk = L.marker(ll, { icon: vehicleIcon(v, sel), title: label, alt: label, keyboard: true, riseOnHover: true }) as TaggedMarker
        mk.options.vstate = v.live.state
        const id = v.id
        mk.on('click', () => {
          const cur = byId.current.get(id)
          if (cur) onSelectRef.current?.(cur)
        })
        mk.on('keypress', (e) => {
          const key = (e as L.LeafletKeyboardEvent).originalEvent.key
          if (key === 'Enter' || key === ' ') mk?.fire('click')
        })
        mk.on('add', () => {
          const node = mk?.getElement()
          node?.setAttribute('aria-label', mk?.options.title ?? '')
          node?.setAttribute('role', 'button')
        })
        live.set(v.id, mk)
        keys.current.set(v.id, key)
        add.push(mk)
      } else {
        if (!mk.getLatLng().equals(ll, 1e-7)) mk.setLatLng(ll)
        if (mk.options.vstate !== v.live.state) {
          mk.options.vstate = v.live.state
          stateChanged = true
        }
        if (keys.current.get(v.id) !== key) {
          mk.setIcon(vehicleIcon(v, sel))
          keys.current.set(v.id, key)
        }
        if (mk.options.title !== label) {
          mk.options.title = label
          const node = mk.getElement()
          node?.setAttribute('title', label)
          node?.setAttribute('aria-label', label)
        }
      }
      mk.setZIndexOffset(sel ? 1000 : 0)
    }
    const remove: TaggedMarker[] = []
    for (const [id, mk] of live) {
      if (!seen.has(id)) {
        remove.push(mk)
        live.delete(id)
        keys.current.delete(id)
      }
    }
    const grp = g as L.MarkerClusterGroup
    if (typeof grp.addLayers === 'function') {
      if (remove.length) grp.removeLayers(remove)
      if (add.length) grp.addLayers(add)
      if (stateChanged) grp.refreshClusters()
    } else {
      remove.forEach((x) => g.removeLayer(x))
      add.forEach((x) => g.addLayer(x))
    }
    if (!fitted.current && withPosition.length > 0) {
      fitted.current = true
      fitAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withPosition, selectedId, cluster])

  // Centrar al seleccionar (desde árbol, tabla o el propio mapa).
  useEffect(() => {
    if (selectedId !== null && centerOnSelect) centerOn(selectedId)
  }, [selectedId, centerOnSelect])

  // Seguimiento: mantiene el vehículo en el centro.
  useEffect(() => {
    const m = map.current
    const v = followId === null ? undefined : byId.current.get(followId)
    if (!m || !v || v.live.lat === null || v.live.lng === null) return
    m.panTo([v.live.lat, v.live.lng], { animate: !reduceMotion() })
  }, [followId, vehicles])

  const choose = (id: string) => {
    setLayerId(id)
    setLayersOpen(false)
    writePrefs({ layer: id, cluster })
  }
  const toggleCluster = () => {
    setCluster((c) => {
      writePrefs({ layer: layerId, cluster: !c })
      return !c
    })
  }
  const selectedHasPos = selectedId !== null && withPosition.some((v) => v.id === selectedId)

  return (
    <div className={cn('relative h-full min-h-[240px] w-full overflow-hidden', className)}>
      <div ref={el} role="region" aria-label="Mapa de la flota" className="absolute inset-0" />
      {vehicles.length > 0 && withPosition.length === 0 && (
        <p role="status" className="absolute left-1/2 top-4 z-[500] -translate-x-1/2 rounded border border-line bg-surface px-3 py-2 text-sm shadow-pop">
          Ningún vehículo tiene posición GPS válida.
        </p>
      )}
      {topLeft && <div className="absolute left-3 top-3 z-[500] flex gap-2">{topLeft}</div>}
      <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
        <button type="button" className={ctrl} aria-label="Ver toda la flota" title="Ver toda la flota" onClick={fitAll} disabled={withPosition.length === 0}>
          <Maximize2 aria-hidden className="h-5 w-5" />
        </button>
        <button type="button" className={ctrl} aria-label="Centrar en el vehículo seleccionado" title="Centrar en el vehículo seleccionado" onClick={() => selectedId !== null && centerOn(selectedId)} disabled={!selectedHasPos}>
          <LocateFixed aria-hidden className="h-5 w-5" />
        </button>
        <button
          type="button" className={cn(ctrl, followId !== null && 'border-accent text-accent')} aria-pressed={followId !== null}
          aria-label="Seguir al vehículo seleccionado" title="Seguir al vehículo seleccionado"
          disabled={!selectedHasPos && followId === null}
          onClick={() => onFollowChange?.(followId !== null ? null : selectedId)}
        >
          <Navigation aria-hidden className="h-5 w-5" />
        </button>
        <button type="button" className={cn(ctrl, cluster && 'border-accent text-accent')} aria-pressed={cluster} aria-label="Agrupar marcadores" title="Agrupar marcadores" onClick={toggleCluster}>
          <Shapes aria-hidden className="h-5 w-5" />
        </button>
        {layers.length > 1 && (
          <div className="relative">
            <button type="button" className={ctrl} aria-label="Capas del mapa" aria-expanded={layersOpen} title="Capas del mapa" onClick={() => setLayersOpen((o) => !o)}>
              <Layers aria-hidden className="h-5 w-5" />
            </button>
            {layersOpen && (
              <fieldset className="absolute right-0 top-12 w-64 rounded border border-line bg-surface p-2 shadow-pop">
                <legend className="sr-only">Capa base</legend>
                {layers.map((l) => (
                  <label key={l.id} className="flex min-h-touch cursor-pointer items-center gap-3 rounded px-2 text-sm hover:bg-subtle">
                    <input type="radio" name="dvr-map-layer" checked={l.id === layerId} onChange={() => choose(l.id)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
                    {l.label}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        )}
      </div>
      <ul aria-label="Leyenda de estados" className="absolute bottom-3 left-3 z-[500] hidden gap-x-3 gap-y-1 rounded border border-line bg-surface/95 px-3 py-2 text-xs shadow-pop lg:grid lg:grid-cols-2">
        {LEGEND.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <StateGlyph state={s} size={14} />
            {STATE_LABEL[s]}
          </li>
        ))}
      </ul>
    </div>
  )
})
