/** Rastro acumulado en el cliente por ventana y vehículo (análisis 11, 1.4). Con tope para no crecer sin límite. */
export const MAX_TRAIL_POINTS = 300

export type LatLng = [number, number]
export type TrailMap = Record<string, LatLng[]>

const key = (win: number, vehicleId: number) => `${win}:${vehicleId}`
export const trailKey = key

/** Añade el punto si cambió respecto al último; devuelve el mismo objeto si no hubo cambios. */
export function appendTrailPoint(trails: TrailMap, win: number, vehicleId: number, lat: number | null, lng: number | null): TrailMap {
  if (lat === null || lng === null || (lat === 0 && lng === 0)) return trails
  const k = key(win, vehicleId)
  const cur = trails[k] ?? []
  const last = cur[cur.length - 1]
  if (last && last[0] === lat && last[1] === lng) return trails
  const next = [...cur, [lat, lng] as LatLng]
  return { ...trails, [k]: next.length > MAX_TRAIL_POINTS ? next.slice(next.length - MAX_TRAIL_POINTS) : next }
}

/** Quita los rastros de vehículos que ya no están en la ventana. */
export function pruneTrails(trails: TrailMap, win: number, keep: ReadonlySet<number>): TrailMap {
  let changed = false
  const out: TrailMap = {}
  for (const [k, v] of Object.entries(trails)) {
    const [w, id] = k.split(':')
    if (Number(w) === win && !keep.has(Number(id))) {
      changed = true
      continue
    }
    out[k] = v
  }
  return changed ? out : trails
}
