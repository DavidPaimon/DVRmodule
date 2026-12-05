import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { cn } from '../../../shared/lib/cn'
import { availableLayers } from '../../monitoreo/map/layers'
import { SPEED_BANDS, speedBand } from './analysis'
import type { StopRange, TrackPoint } from './types'

export type FocusMode = 'vehicle' | 'map'

export interface TrackMapProps {
  points: TrackPoint[]
  stops: StopRange[]
  index: number
  plate: string
  focusMode: FocusMode
  showStops: boolean
  showAlarms: boolean
  showDrift: boolean
  /** Punto a resaltar y centrar (por ejemplo, al elegir una parada de la tabla). */
  highlight?: number | null
  onPointClick?: (index: number) => void
  /** Grosor de la línea (ajustes del usuario). */
  lineWeight?: number
  /** Si se indica, solo se marcan alarmas de estos tipos. */
  alarmFilter?: string[]
  /** Tramo marcado con «Desde aquí / Hasta aquí» (índices de punto). */
  segment?: { start: number | null; end: number | null } | null
  className?: string
}

const BEAR = (a: TrackPoint, b: TrackPoint) => {
  const r = (d: number) => (d * Math.PI) / 180
  const y = Math.sin(r(b.mapLng - a.mapLng)) * Math.cos(r(b.mapLat))
  const x = Math.cos(r(a.mapLat)) * Math.sin(r(b.mapLat)) - Math.sin(r(a.mapLat)) * Math.cos(r(b.mapLat)) * Math.cos(r(b.mapLng - a.mapLng))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

const tag = (text: string, cls: string) =>
  L.divIcon({ className: '', html: `<span class="${cls}" style="display:inline-block;padding:2px 6px;border-radius:4px;font:600 12px system-ui;background:#fff;color:#111;border:1px solid #111;white-space:nowrap">${text}</span>`, iconSize: undefined, iconAnchor: [0, 0] })
const glyph = (svg: string, size = 22) => L.divIcon({ className: '', html: svg, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })

const STOP_SVG = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="2" y="2" width="18" height="18" rx="3" fill="#fff" stroke="#111" stroke-width="2"/><text x="11" y="16" text-anchor="middle" font-size="13" font-weight="700" fill="#111" font-family="system-ui">P</text></svg>'
const ALARM_SVG = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2 L20 19 H2 Z" fill="#fff" stroke="#b91c1c" stroke-width="2"/><text x="11" y="17" text-anchor="middle" font-size="12" font-weight="700" fill="#b91c1c" font-family="system-ui">!</text></svg>'
const arrow = (deg: number) => `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" style="transform:rotate(${deg}deg)"><circle cx="15" cy="15" r="13" fill="#fff" stroke="#111" stroke-width="2"/><path d="M15 5 L22 22 L15 18 L8 22 Z" fill="#2563eb" stroke="#111" stroke-width="1"/></svg>`

const ctrl = 'rounded border border-line bg-surface px-2 text-sm shadow-pop min-h-11'

/** Mapa del recorrido: línea por rangos de velocidad, paradas, alarmas y marcador animado. Necesita contenedor con alto. */
export function TrackMap({ points, stops, index, plate, focusMode, showStops, showAlarms, showDrift, highlight, onPointClick, lineWeight = 4, alarmFilter, segment, className }: TrackMapProps) {
  const layers = useMemo(() => availableLayers(), [])
  const [layerId, setLayerId] = useState(layers[0]!.id)
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const tile = useRef<L.TileLayer | null>(null)
  const route = useRef<L.LayerGroup | null>(null)
  const extras = useRef<L.LayerGroup | null>(null)
  const cur = useRef<L.Marker | null>(null)
  const hl = useRef<L.CircleMarker | null>(null)
  const pointsRef = useRef(points)
  pointsRef.current = points
  const clickRef = useRef(onPointClick)
  clickRef.current = onPointClick

  useEffect(() => {
    if (!el.current || map.current) return
    const m = L.map(el.current, { zoomControl: true, preferCanvas: !/jsdom/i.test(navigator.userAgent) }).setView([4.6, -74.1], 6)
    map.current = m
    route.current = L.layerGroup().addTo(m)
    extras.current = L.layerGroup().addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => {
      const pts = pointsRef.current
      let best = -1
      let bd = Infinity
      for (let i = 0; i < pts.length; i++) {
        const d = (pts[i]!.mapLat - e.latlng.lat) ** 2 + (pts[i]!.mapLng - e.latlng.lng) ** 2
        if (d < bd) { bd = d; best = i }
      }
      const px = best >= 0 ? m.latLngToContainerPoint([pts[best]!.mapLat, pts[best]!.mapLng]).distanceTo(e.containerPoint) : Infinity
      if (best >= 0 && px < 30) clickRef.current?.(best)
    })
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const def = layers.find((l) => l.id === layerId) ?? layers[0]!
    tile.current?.remove()
    tile.current = L.tileLayer(def.url, { attribution: def.attribution, maxZoom: def.maxZoom, subdomains: def.subdomains ?? 'abc' }).addTo(map.current!)
  }, [layerId, layers])

  // Línea, inicio/fin, paradas, alarmas.
  useEffect(() => {
    const m = map.current
    if (!m || !route.current || !extras.current) return
    route.current.clearLayers()
    extras.current.clearLayers()
    const drawn = points.filter((p) => p.valid && (showDrift || !p.drift))
    if (drawn.length === 0) return
    let seg: TrackPoint[] = []
    let band = speedBand(drawn[0]!.speed)
    const flush = () => {
      if (seg.length > 1) L.polyline(seg.map((p) => [p.mapLat, p.mapLng] as [number, number]), { color: SPEED_BANDS[band]!.color, weight: lineWeight, opacity: 0.9 }).addTo(route.current!)
    }
    for (const p of drawn) {
      const b = speedBand(p.speed)
      if (b !== band) {
        seg.push(p)
        flush()
        seg = [p]
        band = b
      } else seg.push(p)
    }
    flush()
    const first = drawn[0]!
    const last = drawn[drawn.length - 1]!
    L.marker([first.mapLat, first.mapLng], { icon: tag('Inicio', 'trk-start'), keyboard: false }).addTo(extras.current)
    L.marker([last.mapLat, last.mapLng], { icon: tag('Fin', 'trk-end'), keyboard: false }).addTo(extras.current)
    if (showStops) {
      for (const s of stops) {
        L.marker([s.lat, s.lng], { icon: glyph(STOP_SVG), title: `Parada ${s.index}` }).on('click', () => clickRef.current?.(s.startIdx)).addTo(extras.current)
      }
    }
    if (showAlarms) {
      for (const p of drawn) {
        if (p.alarmTypes.length > 0 && (!alarmFilter || alarmFilter.length === 0 || p.alarmTypes.some((a) => alarmFilter.includes(a)))) L.marker([p.mapLat, p.mapLng], { icon: glyph(ALARM_SVG), title: `Alarma ${p.alarmTypes.join(', ')}` }).on('click', () => clickRef.current?.(p.index)).addTo(extras.current)
      }
    }
    const sa = segment?.start ?? null
    const se = segment?.end ?? null
    if (sa !== null && points[sa]) L.marker([points[sa]!.mapLat, points[sa]!.mapLng], { icon: tag(`Inicio de tramo (punto ${sa + 1})`, 'trk-seg-start'), keyboard: false }).addTo(extras.current)
    if (se !== null && points[se]) L.marker([points[se]!.mapLat, points[se]!.mapLng], { icon: tag(`Fin de tramo (punto ${se + 1})`, 'trk-seg-end'), keyboard: false }).addTo(extras.current)
    if (sa !== null && se !== null && sa < se) {
      const part = points.slice(sa, se + 1).filter((p) => p.valid && !p.drift)
      if (part.length > 1) L.polyline(part.map((p) => [p.mapLat, p.mapLng] as [number, number]), { color: '#111', weight: lineWeight + 3, opacity: 0.5 }).addTo(extras.current)
    }
    m.fitBounds(L.latLngBounds(drawn.map((p) => [p.mapLat, p.mapLng] as [number, number])), { padding: [30, 30], maxZoom: 17 })
  }, [points, stops, showStops, showAlarms, showDrift, lineWeight, alarmFilter, segment])

  // Marcador actual.
  useEffect(() => {
    const m = map.current
    const p = points[index]
    if (!m || !p) {
      cur.current?.remove()
      cur.current = null
      return
    }
    const next = points[index + 1] ?? p
    const prev = points[index - 1] ?? p
    const deg = index < points.length - 1 ? BEAR(p, next) : BEAR(prev, p)
    const icon = glyph(arrow(deg), 30)
    if (!cur.current) cur.current = L.marker([p.mapLat, p.mapLng], { icon, title: plate, zIndexOffset: 1000, keyboard: false }).addTo(m)
    else {
      cur.current.setLatLng([p.mapLat, p.mapLng])
      cur.current.setIcon(icon)
    }
    if (focusMode === 'map') m.panTo([p.mapLat, p.mapLng], { animate: false })
    else if (!m.getBounds().contains([p.mapLat, p.mapLng])) m.panTo([p.mapLat, p.mapLng], { animate: false })
  }, [index, points, plate, focusMode])

  useEffect(() => {
    const m = map.current
    hl.current?.remove()
    hl.current = null
    const p = highlight !== null && highlight !== undefined ? points[highlight] : undefined
    if (!m || !p) return
    hl.current = L.circleMarker([p.mapLat, p.mapLng], { radius: 14, color: '#111', weight: 3, fillOpacity: 0 }).addTo(m)
    m.setView([p.mapLat, p.mapLng], Math.max(m.getZoom(), 15))
  }, [highlight, points])

  return (
    <div className={cn('relative isolate min-h-[16rem]', className)}>
      <div ref={el} className="absolute inset-0 z-0" role="application" aria-label={`Mapa del recorrido de ${plate}`} />
      <div className="absolute right-2 top-2 z-[500] flex flex-col gap-2">
        <label className="sr-only" htmlFor="trk-layer">Capa del mapa</label>
        <select id="trk-layer" value={layerId} onChange={(e) => setLayerId(e.target.value as typeof layerId)} className={ctrl}>
          {layers.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
      </div>
      <ul className="absolute bottom-2 left-2 z-[500] flex flex-wrap gap-x-3 gap-y-1 rounded border border-line bg-surface/95 px-2 py-1 text-xs shadow-pop" aria-label="Leyenda de velocidad">
        {SPEED_BANDS.map((b) => (
          <li key={b.id} className="flex items-center gap-1.5"><span aria-hidden className="inline-block h-1 w-5 rounded" style={{ background: b.color }} />{b.label}</li>
        ))}
      </ul>
    </div>
  )
}
