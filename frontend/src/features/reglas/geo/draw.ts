import { distanceMeters } from './geometry'
import type { LatLng, Shape, ShapeKind } from './types'

/** Estado del dibujo: la forma actual y, en círculo/rectángulo, la primera esquina ya marcada. */
export interface DrawState {
  tool: ShapeKind
  shape: Shape | null
  anchor: LatLng | null
}

export const initialDraw = (shape: Shape | null = null): DrawState => ({ tool: shape?.kind ?? 'polygon', shape, anchor: null })

export function selectTool(s: DrawState, tool: ShapeKind): DrawState {
  return s.tool === tool ? s : { tool, shape: null, anchor: null }
}

/** Un toque o clic en el mapa según la herramienta activa. */
export function applyClick(s: DrawState, pos: LatLng): DrawState {
  switch (s.tool) {
    case 'point':
      return { ...s, shape: { kind: 'point', pos }, anchor: null }
    case 'circle':
      if (!s.anchor) return { ...s, anchor: pos, shape: { kind: 'circle', center: pos, radius: 0 } }
      return { ...s, anchor: null, shape: { kind: 'circle', center: s.anchor, radius: Math.max(1, Math.round(distanceMeters(s.anchor, pos))) } }
    case 'rectangle':
      if (!s.anchor) return { ...s, anchor: pos, shape: null }
      return { ...s, anchor: null, shape: { kind: 'rectangle', a: s.anchor, b: pos } }
    case 'polygon':
    case 'route': {
      const prev = s.shape && s.shape.kind === s.tool ? s.shape.points : []
      return { ...s, shape: { kind: s.tool, points: [...prev, pos] } }
    }
  }
}

/** Deshace el último punto, o la esquina pendiente. */
export function undo(s: DrawState): DrawState {
  if (s.anchor) return { ...s, anchor: null, shape: s.tool === 'circle' ? null : s.shape }
  const sh = s.shape
  if (!sh) return s
  if (sh.kind === 'polygon' || sh.kind === 'route') {
    const points = sh.points.slice(0, -1)
    return { ...s, shape: points.length ? { kind: sh.kind, points } : null }
  }
  return { ...s, shape: null }
}

export const clear = (s: DrawState): DrawState => ({ ...s, shape: null, anchor: null })

/** Mueve un vértice arrastrado: índice del vértice dentro de la forma. */
export function moveVertex(s: DrawState, index: number, pos: LatLng): DrawState {
  const sh = s.shape
  if (!sh) return s
  switch (sh.kind) {
    case 'point':
      return { ...s, shape: { kind: 'point', pos } }
    case 'circle':
      return { ...s, shape: { ...sh, center: pos } }
    case 'rectangle':
      return { ...s, shape: index === 0 ? { ...sh, a: pos } : { ...sh, b: pos } }
    case 'polygon':
    case 'route':
      return { ...s, shape: { ...sh, points: sh.points.map((p, i) => (i === index ? pos : p)) } }
  }
}

export function setRadius(s: DrawState, radius: number): DrawState {
  return s.shape?.kind === 'circle' ? { ...s, shape: { ...s.shape, radius } } : s
}

export function setPointCoords(s: DrawState, pos: LatLng): DrawState {
  return s.shape?.kind === 'point' ? { ...s, shape: { kind: 'point', pos } } : s
}

/** Vértices editables (arrastrables) de una forma. */
export function vertices(shape: Shape | null): LatLng[] {
  if (!shape) return []
  switch (shape.kind) {
    case 'point':
      return [shape.pos]
    case 'circle':
      return [shape.center]
    case 'rectangle':
      return [shape.a, shape.b]
    default:
      return shape.points
  }
}
