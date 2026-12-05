import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './map.css'
import { vertices } from '../geo/draw'
import { boundsOf, rectanglePoints } from '../geo/geometry'
import type { LatLng, Shape } from '../geo/types'

export interface MapEditorProps {
  shape: Shape | null
  anchor: LatLng | null
  /** Otras geocercas, solo como referencia visual. */
  context?: Shape[]
  color: string
  onClick: (pos: LatLng) => void
  onMoveVertex: (index: number, pos: LatLng) => void
}

const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const handle = (cls: string) => L.divIcon({ className: cls, html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 14] })

function draw(group: L.LayerGroup, shape: Shape, style: L.PathOptions) {
  switch (shape.kind) {
    case 'circle':
      if (shape.radius > 0) L.circle(shape.center, { ...style, radius: shape.radius }).addTo(group)
      break
    case 'rectangle':
      L.polygon(rectanglePoints(shape.a, shape.b), style).addTo(group)
      break
    case 'polygon':
      L.polygon(shape.points, style).addTo(group)
      break
    case 'route':
      L.polyline(shape.points, style).addTo(group)
      break
    case 'point':
      break
  }
}

/** Mapa Leaflet de edición: un toque añade puntos, los vértices se arrastran con el dedo o el ratón. */
export default function MapEditor({ shape, anchor, context = [], color, onClick, onMoveVertex }: MapEditorProps) {
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const fitted = useRef(false)
  const handlers = useRef({ onClick, onMoveVertex })
  handlers.current = { onClick, onMoveVertex }

  useEffect(() => {
    if (!host.current) return
    const m = L.map(host.current, { zoomControl: true }).setView([0, -60], 3)
    L.tileLayer(OSM, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => handlers.current.onClick([e.latlng.lat, e.latlng.lng]))
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    const g = layer.current
    if (!m || !g) return
    g.clearLayers()
    const css = `#${color.replace('#', '')}`
    for (const c of context) draw(g, c, { color: '#888888', weight: 1, fillOpacity: 0.05, dashArray: '4 4', interactive: false })
    if (shape) draw(g, shape, { color: css, weight: 3, fillOpacity: 0.15 })
    if (anchor) L.marker(anchor, { icon: handle('dvr-handle dvr-anchor'), interactive: false }).addTo(g)
    vertices(shape).forEach((v, i) => {
      const mk = L.marker(v, { icon: handle('dvr-handle'), draggable: true }).addTo(g)
      mk.on('dragend', () => {
        const p = mk.getLatLng()
        handlers.current.onMoveVertex(i, [p.lat, p.lng])
      })
    })
    if (shape && !fitted.current) {
      fitted.current = true
      const [a, b] = boundsOf(shape)
      if (a[0] !== b[0] || a[1] !== b[1]) m.fitBounds([a, b], { padding: [30, 30] })
      else m.setView(a, 15)
    }
  }, [shape, anchor, context, color])

  return <div ref={host} role="application" aria-label="Mapa para dibujar la geocerca" className="h-[55vh] min-h-72 w-full rounded border border-line lg:h-[60vh]" />
}
