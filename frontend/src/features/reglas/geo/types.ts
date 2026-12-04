export type LatLng = [lat: number, lon: number]

export type Shape =
  | { kind: 'point'; pos: LatLng }
  | { kind: 'circle'; center: LatLng; radius: number }
  | { kind: 'rectangle'; a: LatLng; b: LatLng }
  | { kind: 'polygon'; points: LatLng[] }
  | { kind: 'route'; points: LatLng[] }

export type ShapeKind = Shape['kind']

export const SHAPE_LABEL: Record<ShapeKind, string> = {
  point: 'Punto',
  circle: 'Círculo',
  rectangle: 'Rectángulo',
  polygon: 'Polígono',
  route: 'Ruta',
}

/** Marca del CMS en su formato corto (`allMarkerLists`). */
export interface RawMarker {
  i: number | string
  n?: string
  m?: number
  t?: number
  s?: number
  lat?: number | string
  lon?: number | string
  jingDu?: string
  weiDu?: string
  radius?: number | string
  r?: number | string
  c?: string
  color?: string
  tt?: number
  type?: number
  remark?: string
  rm?: string
}

export interface Marker {
  id: string
  name: string
  markerType: number
  /** 1 = región administrativa precargada (solo lectura). */
  areaType: number
  share: number
  color: string
  placeType: number
  remark: string
  shape: Shape | null
}
