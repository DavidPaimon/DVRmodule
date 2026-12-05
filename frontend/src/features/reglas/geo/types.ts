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
  /** Solo en el detalle (`findArea`), no en la lista corta. */
  radius?: number | string
  color?: string
  type?: number
  remark?: string
  markerType?: number
  name?: string
  mapType?: number
  share?: number | string
  /** Claves de la lista corta: `mt` tipo de mapa, `tt` tipo de lugar. */
  mt?: number
  tt?: number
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
  mapType?: number
}
