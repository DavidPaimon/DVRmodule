import { describe, expect, it } from 'vitest'
import { decimate, distanceBands, parseTrackPage, runPool, toServerTime, trackDistanceKm, validateQuery } from './multiTrack'

describe('multiTrack', () => {
  it('valida vehículos, orden y máximo de 7 días', () => {
    expect(validateQuery(0, '2026-12-01T00:00', '2026-12-02T00:00')).toMatch(/vehículo/)
    expect(validateQuery(1, '2026-12-03T00:00', '2026-12-02T00:00')).toMatch(/posterior/)
    expect(validateQuery(1, '2026-12-01T00:00', '2026-12-08T00:01')).toMatch(/7 días/)
    expect(validateQuery(1, '2026-12-01T00:00', '2026-12-08T00:00')).toBeNull()
    expect(validateQuery(1, '', '2026-12-08T00:00')).toMatch(/fecha/)
  })
  it('formatea la hora del servidor', () => {
    expect(toServerTime(new Date(2026, 11, 4, 9, 5, 7))).toBe('2026-12-04 09:05:07')
  })
  it('normaliza páginas: omite puntos inválidos y tolera ausencias', () => {
    const p = parseTrackPage({ infos: [{ geocoderLat: 4.6, geocoderLng: -74.1, gpsTime: '2026-12-04 08:00:00' }, { isGpsValid: false, lat: 1, lng: 1 }, { lat: 0, lng: 0 }, null, {}], cacheKey: 'abc' })
    expect(p.points).toHaveLength(1)
    expect(p.rows).toBe(5)
    expect(p.cacheKey).toBe('abc')
    expect(parseTrackPage(undefined)).toEqual({ points: [], rows: 0, cacheKey: null })
  })
  it('calcula distancia y descarta saltos imposibles', () => {
    const a = { lat: 4.6, lng: -74.1, time: '2026-12-04 08:00:00' }
    const b = { lat: 4.7, lng: -74.1, time: '2026-12-04 08:30:00' } // ~11 km en 30 min
    const jump = { lat: 6.7, lng: -74.1, time: '2026-12-04 08:30:10' }
    expect(trackDistanceKm([a, b])).toBeGreaterThan(10)
    expect(trackDistanceKm([a, b])).toBeLessThan(12)
    expect(trackDistanceKm([b, jump])).toBe(0)
  })
  it('reduce puntos conservando extremos y arma rangos con vehículos', () => {
    const pts = Array.from({ length: 5000 }, (_, i) => i)
    const d = decimate(pts, 100)
    expect(d).toHaveLength(100)
    expect(d[0]).toBe(0)
    expect(d[99]).toBe(4999)
    expect(distanceBands([5, 7, 60, 2000]).map((b) => [b.label, b.count])).toEqual([['0 a 10', 2], ['50 a 100', 1], ['más de 1000', 1]])
  })
  it('el pool respeta la concurrencia y se detiene al cancelar', async () => {
    let active = 0
    let peak = 0
    const ctl = new AbortController()
    const seen: number[] = []
    await runPool([1, 2, 3, 4, 5, 6], 2, async (n) => {
      active++
      peak = Math.max(peak, active)
      await new Promise((r) => setTimeout(r, 5))
      seen.push(n)
      if (n === 2) ctl.abort()
      active--
    }, ctl.signal)
    expect(peak).toBe(2)
    expect(seen.length).toBeLessThan(6)
  })
})
