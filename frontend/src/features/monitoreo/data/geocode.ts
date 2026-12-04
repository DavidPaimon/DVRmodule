import { useEffect, useState } from 'react'
import { cms } from '../../../shared/api/cms'
import { TO_MAP } from './api'

/**
 * Geocodificación inversa. El servidor ya manda `ps` (dirección resuelta) cuando la tiene; si no, se
 * pregunta a `analysisLocation` (lote por coordenadas). Caché por coordenada redondeada, máximo 3
 * resoluciones simultáneas y sin reintentar un fallo durante 10 s (igual que `GeocoderUtils`).
 */
const cache = new Map<string, string>()
const failedAt = new Map<string, number>()
const waiting: Array<() => void> = []
let active = 0
const MAX_ACTIVE = 3
const RETRY_MS = 10_000

export const geoKey = (lat: number, lng: number): string => `${lat.toFixed(4)},${lng.toFixed(4)}`

function extractAddress(raw: unknown): string | null {
  const root = raw as { mapLocation?: unknown[] } | null
  const first = root?.mapLocation?.[0]
  if (typeof first === 'string') return first.trim() || null
  if (first && typeof first === 'object') {
    const o = first as Record<string, unknown>
    const v = o.address ?? o.addr ?? o.location ?? o.name
    return typeof v === 'string' && v.trim() ? v.trim() : null
  }
  return null
}

async function slot<T>(run: () => Promise<T>): Promise<T> {
  if (active >= MAX_ACTIVE) await new Promise<void>((r) => waiting.push(r))
  active++
  try {
    return await run()
  } finally {
    active--
    waiting.shift()?.()
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const key = geoKey(lat, lng)
  const hit = cache.get(key)
  if (hit) return hit
  const failed = failedAt.get(key)
  if (failed && Date.now() - failed < RETRY_MS) return null
  try {
    const raw = await slot(() => cms<unknown>('StandardReportAlarmAction_analysisLocation', { latlng: `${lat},${lng}`, toMap: TO_MAP }, { timeoutMs: 10_000 }))
    const address = extractAddress(raw)
    if (address) cache.set(key, address)
    else failedAt.set(key, Date.now())
    return address
  } catch {
    failedAt.set(key, Date.now())
    return null
  }
}

export function clearGeocodeCache(): void {
  cache.clear()
  failedAt.clear()
}

/** Dirección legible de una posición: la conocida, la resuelta o undefined mientras no exista. */
export function useAddress(lat: number | null, lng: number | null, known?: string | null): { address: string | null; loading: boolean } {
  const [resolved, setResolved] = useState<{ key: string; address: string | null } | null>(null)
  const key = lat !== null && lng !== null ? geoKey(lat, lng) : null
  useEffect(() => {
    if (known || key === null || lat === null || lng === null) return
    if (cache.has(key)) {
      setResolved({ key, address: cache.get(key) ?? null })
      return
    }
    let alive = true
    void reverseGeocode(lat, lng).then((address) => alive && setResolved({ key, address }))
    return () => {
      alive = false
    }
  }, [key, lat, lng, known])
  if (known) return { address: known, loading: false }
  if (key === null) return { address: null, loading: false }
  if (resolved?.key === key) return { address: resolved.address, loading: false }
  return { address: cache.get(key) ?? null, loading: !cache.has(key) }
}
