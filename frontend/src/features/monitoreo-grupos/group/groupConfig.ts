/** Configuración guardada de «Monitoreo por grupos» (parámetro de usuario tipo 7 de CMSV6). Análisis 11, 1.5. */
export const MAX_VEHICLES_PER_WINDOW = 500
export const MAX_TITLE = 20
/** Límite del cliente original: el servidor puede truncar lo que pase de aquí, así que no se envía. */
export const MAX_SERIALIZED = 2048
export const MAX_WINDOWS = 9

export type GridSide = 1 | 2 | 3

export interface WindowConfig {
  title: string
  /** `Vehicle.id` (vid), no placa. */
  vehicleIds: number[]
}

export interface GroupConfig {
  grid: GridSide
  windows: WindowConfig[]
}

export const windowCount = (grid: GridSide): number => grid * grid
export const defaultTitle = (index: number): string => `Ventana ${index + 1}`

export function emptyConfig(grid: GridSide = 2): GroupConfig {
  return { grid, windows: Array.from({ length: MAX_WINDOWS }, (_, i) => ({ title: defaultTitle(i), vehicleIds: [] })) }
}

/** Quita caracteres especiales y recorta al máximo (el original usa `cleanSpelChar2`). */
export function cleanTitle(raw: string): string {
  return raw.replace(/[<>"'`\\&%$#@^*|{}[\]=+]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, MAX_TITLE)
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * Lee `groupMonitorData` (objeto con `sp` en texto JSON) o directamente el JSON de `sp`.
 * Tolerante: lo roto o ausente da la configuración vacía; ids inválidos o repetidos se descartan.
 */
export function parseSavedConfig(raw: unknown): GroupConfig {
  const cfg = emptyConfig()
  let sp: unknown = raw
  if (isRecord(raw) && 'sp' in raw) sp = raw.sp
  if (typeof sp === 'string') {
    try {
      sp = JSON.parse(sp)
    } catch {
      return cfg
    }
  }
  if (!isRecord(sp)) return cfg
  const n = Number(sp.winNum)
  cfg.grid = n === 1 || n === 2 || n === 3 ? n : 2
  const data = isRecord(sp.winVehicleData) ? sp.winVehicleData : {}
  const titles = isRecord(sp.winTitles) ? sp.winTitles : {}
  for (let i = 0; i < MAX_WINDOWS; i++) {
    const ids = data[String(i)]
    if (Array.isArray(ids)) {
      const seen = new Set<number>()
      for (const x of ids) {
        const id = Number(x)
        if (Number.isFinite(id) && id > 0 && !seen.has(id)) seen.add(id)
      }
      cfg.windows[i]!.vehicleIds = [...seen].slice(0, MAX_VEHICLES_PER_WINDOW)
    }
    const t = titles[String(i)]
    if (typeof t === 'string' && cleanTitle(t)) cfg.windows[i]!.title = cleanTitle(t)
  }
  return cfg
}

/** Quita de la configuración los vehículos que ya no existen o no están autorizados (se descartan en silencio, como CMSV6). */
export function pruneConfig(cfg: GroupConfig, validIds: ReadonlySet<number>): GroupConfig {
  return { ...cfg, windows: cfg.windows.map((w) => ({ ...w, vehicleIds: w.vehicleIds.filter((id) => validIds.has(id)) })) }
}

/** Texto para `strParam`: `{winNum, winVehicleData, winTitles}` con solo las ventanas usadas. */
export function serializeConfig(cfg: GroupConfig): string {
  const winVehicleData: Record<string, number[]> = {}
  const winTitles: Record<string, string> = {}
  cfg.windows.slice(0, MAX_WINDOWS).forEach((w, i) => {
    if (w.vehicleIds.length > 0) winVehicleData[String(i)] = w.vehicleIds
    if (w.vehicleIds.length > 0 || w.title !== defaultTitle(i)) winTitles[String(i)] = w.title
  })
  return JSON.stringify({ winNum: cfg.grid, winVehicleData, winTitles })
}

/** Mensaje de error si no se puede guardar; null si todo está bien. */
export function validateConfig(cfg: GroupConfig): string | null {
  const used = cfg.windows.slice(0, windowCount(cfg.grid))
  const over = used.findIndex((w) => w.vehicleIds.length > MAX_VEHICLES_PER_WINDOW)
  if (over >= 0) return `La ventana «${used[over]!.title}» tiene más de ${MAX_VEHICLES_PER_WINDOW} vehículos.`
  if (serializeConfig(cfg).length > MAX_SERIALIZED) {
    return 'Hay demasiados vehículos para guardar la configuración (límite del servidor). Quita algunos vehículos o ventanas.'
  }
  return null
}
