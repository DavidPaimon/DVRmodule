import { cmsPost, assertResultOk } from '../../../shared/api/cmsPost'
import type { Vehicle } from '../../monitoreo/types'
import { MAX_PAGES, PAGE_RECORDS, parseTrackPage, type TrackPoint } from './multiTrack'

/** Sistema de coordenadas del CMS: 10 = OSM (WGS84). */
const TO_MAP = 10

export interface TrackResult {
  points: TrackPoint[]
  /** true si se cortó por el tope de páginas. */
  truncated: boolean
}

/**
 * Recorrido de un vehículo (`StandardTrackAction_query`, solo lectura). Pagina de 500 en 500 reenviando `cacheKey`.
 * `vehiIdno` lleva el id numérico del vehículo (vid), no la placa (análisis 11, 2.5).
 */
export async function fetchVehicleTrack(vehicle: Vehicle, begin: string, end: string, signal?: AbortSignal, onPage?: (n: number) => void): Promise<TrackResult> {
  const dev = vehicle.devIdnos[0]
  if (!dev) throw new Error('El vehículo no tiene un dispositivo GPS asociado.')
  const all: TrackPoint[] = []
  let cacheKey: string | null = null
  for (let page = 1; page <= MAX_PAGES; page++) {
    const raw: unknown = await cmsPost('StandardTrackAction_query', {
      pageRecords: PAGE_RECORDS, currentPage: page, lbShowInvalid: false, closeParse: 1, cacheKey,
      vehiIdno: vehicle.id, devIdno: dev, begintime: begin, endtime: end, parkTime: 0, distance: 0, trackType: 1, toMap: TO_MAP, requestType: 2,
    }, { signal, timeoutMs: 60_000 })
    assertResultOk(raw as { result?: unknown })
    const p = parseTrackPage(raw)
    for (const pt of p.points) all.push(pt)
    onPage?.(page)
    cacheKey = p.cacheKey ?? cacheKey
    if (p.rows < PAGE_RECORDS) return { points: all, truncated: false }
  }
  return { points: all, truncated: true }
}
