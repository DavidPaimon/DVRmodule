import { beforeEach, describe, expect, it } from 'vitest'
import { AlarmEngine, LIMITS } from './engine'
import type { VehicleRef } from './types'

const vehicles: Record<string, VehicleRef> = {
  D1: { id: 1, plate: 'AAA111', company: 'Empresa A' },
  D2: { id: 2, plate: 'BBB222', company: 'Empresa B' },
  DX: { id: 3, plate: 'CCC333', company: 'Empresa C', disabled: true },
}
const raw = (o: Record<string, unknown>) => ({ DevIDNO: 'D1', guid: 'g1', time: '2026-12-04 10:00:00', type: 11, stType: 11, Gps: { mlat: 4.6, mlng: -74.1, sp: 855, t4: 7 }, ...o })

let e: AlarmEngine
beforeEach(() => {
  e = new AlarmEngine()
  e.configure({ resolve: (d) => vehicles[d] })
})

describe('AlarmEngine', () => {
  it('fusiona inicio y fin por guid y cuenta una sola vez', () => {
    const a = e.ingest([raw({})])
    expect(a.fresh).toHaveLength(1)
    const b = e.ingest([raw({ type: 61, time: '2026-12-04 10:05:00' }), raw({})])
    expect(b.fresh).toHaveLength(0)
    const [row] = e.getRows('speed')
    expect(row?.armSum).toBe(1)
    expect(row?.last.end?.time).toBe('2026-12-04 10:05:00')
    expect(row?.last.start?.gps.speedKmh).toBe(85.5)
  })

  it('una fila por vehículo y categoría, con contadores de atendidas', () => {
    e.ingest([raw({}), raw({ guid: 'g2', time: '2026-12-04 10:01:00', hd: 1 }), raw({ guid: 'g3', type: 636, stType: 636 })])
    expect(e.getRows('speed')).toHaveLength(1)
    const row = e.getRows('speed')[0]
    expect([row?.armSum, row?.armSumHandled]).toEqual([2, 1])
    expect(e.getRows('safety')).toHaveLength(1)
    expect(e.pendingCount).toBe(2)
  })

  it('descarta ocultas, ignoradas, vehículo inexistente, deshabilitado y bloqueos', () => {
    e.configure({ isShielded: (t) => t === 12, shieldedVehicleIds: new Set([2]) })
    const r = e.ingest([raw({ guid: 'a', type: 109, stType: 109 }), raw({ guid: 'b', type: 143, stType: 143 }), raw({ guid: 'c', DevIDNO: 'ZZ' }), raw({ guid: 'd', DevIDNO: 'DX' }), raw({ guid: 'e', type: 12, stType: 12 }), raw({ guid: 'f', DevIDNO: 'D2' })])
    expect(r.dropped).toBe(6)
    expect(e.getRows()).toHaveLength(0)
  })

  it('en línea/fuera de línea (17/67) no entra a la tabla', () => {
    const r = e.ingest([raw({ type: 67, stType: 67, guid: 'o' }), raw({ type: 17, stType: 17, guid: 'p' })])
    expect(r.online).toHaveLength(2)
    expect(e.online.get('D1')).toBe(true)
    expect(e.getRows()).toHaveLength(0)
  })

  it('avisos 113: inspección y riesgo; sin permiso de intercom ignora 127', () => {
    const r = e.ingest([raw({ type: 113, stType: 113, info: 21, guid: 'n1' }), raw({ type: 113, stType: 113, info: 70, p2: 3, guid: 'n2' }), raw({ type: 127, stType: 127, guid: 'n3' })])
    expect(r.notices.map((n) => n.kind)).toEqual(['inspection', 'risk'])
    expect(e.notices[0]?.text).toContain('nivel 3')
    expect(r.dropped).toBe(1)
  })

  it('quitar atendidas y limpiar categoría', () => {
    e.ingest([raw({ hd: 1 }), raw({ guid: 'g2' })])
    expect(e.clearProcessed('speed')).toBe(1)
    expect(e.getRows('speed')[0]?.armSum).toBe(1)
    expect(e.clearAll('speed')).toBe(1)
    expect(e.getRows()).toHaveLength(0)
  })

  it('markHandled suma una sola vez; la categoría abierta no genera pendiente', () => {
    e.setViewing('speed')
    e.ingest([raw({})])
    expect(e.unread.has('speed')).toBe(false)
    e.markHandled(['g1'], 'ok', 2)
    e.markHandled(['g1'], 'ok', 2)
    expect(e.getRows('speed')[0]?.armSumHandled).toBe(1)
  })

  it('purga las más antiguas al superar el límite', () => {
    const many = Array.from({ length: LIMITS.events + 5 }, (_, i) => raw({ guid: `x${i}`, time: `2026-12-04 10:${pad(Math.floor(i / 60) % 60)}:${pad(i % 60)}` }))
    e.ingest(many)
    const total = e.getRows().reduce((s, r) => s + r.armSum, 0)
    expect(total).toBeLessThanOrEqual(LIMITS.events - LIMITS.purge + 5)
    expect(e.getEvent('x0')).toBeUndefined()
  })
})

const pad = (n: number) => String(n).padStart(2, '0')
