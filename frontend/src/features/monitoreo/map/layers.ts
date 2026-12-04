/**
 * Capas base disponibles (análisis 12, 6.2). En Colombia (WGS84) solo sirven los mapas sin corrección
 * de coordenadas: OSM (10), Google tiles (11) y tiles propios del servidor (8). Baidu, Gaode y similares
 * (BD09/GCJ02) se descartan a propósito.
 */
export interface MapLayerDef {
  id: 'osm' | 'google' | 'googleSat' | 'offline'
  label: string
  /** Tipo de mapa de CMSV6 al que corresponde (para `mapShield`). */
  cmsType: number
  url: string
  attribution: string
  subdomains?: string
  maxZoom: number
}

export const MAP_LAYERS: MapLayerDef[] = [
  { id: 'osm', label: 'Mapa (OpenStreetMap)', cmsType: 10, url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© OpenStreetMap', maxZoom: 19 },
  { id: 'google', label: 'Mapa (Google)', cmsType: 11, url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', subdomains: '0123', attribution: '© Google', maxZoom: 20 },
  { id: 'googleSat', label: 'Satélite (Google)', cmsType: 11, url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', subdomains: '0123', attribution: '© Google', maxZoom: 20 },
  { id: 'offline', label: 'Mapa del servidor (sin conexión)', cmsType: 8, url: '/offlinemap/tiles_google/{z}/{x}/{y}.jpg', attribution: 'Servidor propio', maxZoom: 18 },
]

/** Orden de bits de `mapShield` (bit en 1 = mapa bloqueado) según `mapConfig`. */
const SHIELD_ORDER = [3, 1, 9, 4, 7, 8, 12, 0, 10, 11, 18]

export function isMapTypeBlocked(mapShield: number | undefined, cmsType: number): boolean {
  if (!mapShield) return false
  const i = SHIELD_ORDER.indexOf(cmsType)
  return i >= 0 && Math.floor(mapShield / 2 ** i) % 2 === 1
}

export interface AvailableLayersOptions {
  /** `mapShield` del usuario (loadIndexCommData). */
  mapShield?: number
  /** Incluir los tiles propios del servidor (solo si existen en el despliegue). */
  offline?: boolean
  /** Incluir capas de Google. Por defecto sí. */
  google?: boolean
}

export function availableLayers({ mapShield, offline = false, google = true }: AvailableLayersOptions = {}): MapLayerDef[] {
  return MAP_LAYERS.filter((l) => (l.id === 'offline' ? offline : l.cmsType === 11 ? google : true)).filter((l) => !isMapTypeBlocked(mapShield, l.cmsType))
}
