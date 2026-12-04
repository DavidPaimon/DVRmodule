import { describe, expect, it } from 'vitest'
import { normalizeFleet, normalizeStatuses, toMonitorVehicles } from '../monitoreo/data/normalize'
import { buildMockFleetResponse, buildMockSeeds, buildMockStatusResponse } from '../monitoreo/__mocks__/fleet'
import { mockAlarm } from './__mocks__/handlers'
import { computeRiskCounts, emptyEngine, ingestAlarms, isStart, MAX_ROWS, removeAlarms, sortedRows, type IngestContext } from './engine'
import { parseAlarmTime } from './normalize'
import { buildRanking } from './RankingDialog'
import type { RiskEntry } from './types'

const vehicles = toMonitorVehicles(normalizeFleet(buildMockFleetResponse({ size: 80 })), normalizeStatuses(buildMockStatusResponse('*', { size: 80 })))
const byDev = new Map(vehicles.flatMap((v) => v.devIdnos.map((d) => [d, v] as const)))
const seeds = buildMockSeeds({ size: 80 })
const ctx = (over: Partial<IngestContext> = {}): IngestContext => ({ vehicleByDev: byDev, shield: new Set(), protocol: null, soundEnabled: false, soundTypes: new Set(), ...over })
const dev = (i: number) => seeds[i]!.devId

describe('ingestAlarms', () => {
  it('une inicio y fin por guid en una sola alarma y una sola fila', () => {
    const r1 = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'g1', { time: '2026-12-04 08:00:00' })], ctx())
    const r2 = ingestAlarms(r1.state, [mockAlarm(dev(0), 'g1', { type: 800, stType: 801, time: '2026-12-04 08:00:20' })], ctx())
    const a = r2.state.alarms.g1!
    expect(Object.keys(r2.state.alarms)).toEqual(['g1'])
    expect(a.startAt).toBe(parseAlarmTime('2026-12-04 08:00:00'))
    expect(a.endAt).toBe(parseAlarmTime('2026-12-04 08:00:20'))
    expect(a.startSpeed).toBe(52)
    expect(a.startPos).toBe('4.600000, -74.100000')
    expect(r2.started).toHaveLength(0)
    expect(sortedRows(r2.state)).toHaveLength(1)
  })
  it('reconoce el inicio de la alarma 149 por el bit 4 de p1', () => {
    expect(isStart(149, 0, 0)).toBe(true)
    expect(isStart(149, 0, 4)).toBe(false)
    expect(isStart(800, 801, 0)).toBe(false)
    expect(isStart(800, 0, 0)).toBe(true)
  })
  it('descarta vehículo desconocido, tipo bloqueado y vehículo inhabilitado', () => {
    const blocked = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'a'), mockAlarm('NOEXISTE', 'b'), mockAlarm(dev(1), 'c', { type: 900, stType: 900 })], ctx({ shield: new Set([900]) }))
    expect(Object.keys(blocked.state.alarms)).toEqual(['a'])
    expect(blocked.dropped).toBe(2)
    const off = new Map([[dev(0), { ...vehicles[0]!, usageStatus: 2 }]])
    expect(ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'a')], ctx({ vehicleByDev: off })).dropped).toBe(1)
  })
  it('cuenta adjuntos aunque lleguen antes que la alarma', () => {
    const r1 = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'm1', { type: 638, stType: 0, desc: 'g1' })], ctx())
    const r2 = ingestAlarms(r1.state, [mockAlarm(dev(0), 'g1')], ctx())
    expect(r2.state.alarms.g1!.mediaCount).toBe(1)
    const r3 = ingestAlarms(r2.state, [mockAlarm(dev(0), 'x', { type: 688, stType: 0, desc: 'g1' })], ctx())
    expect(r3.state.alarms.g1!.mediaCount).toBe(2)
    expect(r3.mediaNotices).toHaveLength(1)
  })
  it('113/70 ajusta el riesgo del vehículo y no crea fila', () => {
    const v = vehicles[0]!
    const r = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'r', { type: 113, stType: 113, info: 70, p1: v.id, p2: 3, p3: 91 })], ctx())
    expect(r.state.riskVehicles[v.id]).toMatchObject({ level: 3, score: 91, highCount: 1 })
    expect(sortedRows(r.state)).toHaveLength(0)
    expect(computeRiskCounts(r.state, new Map([[v.id, v]])).r1).toEqual({ current: 1, today: 1 })
  })
  it('suena solo con sonido activo, tipo elegido y riesgo > 0', () => {
    const v = vehicles[0]!
    const base = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'r', { type: 113, info: 70, p1: v.id, p2: 2, p3: 40 })], ctx()).state
    const c = ctx({ soundEnabled: true, soundTypes: new Set([800]) })
    expect(ingestAlarms(base, [mockAlarm(dev(0), 'g')], c).sounds).toEqual([2])
    expect(ingestAlarms(base, [mockAlarm(dev(0), 'g')], ctx({ soundEnabled: false, soundTypes: new Set([800]) })).sounds).toEqual([])
    expect(ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'g')], c).sounds).toEqual([])
  })
  it('conserva como máximo 50 vehículos, los de alarma más reciente', () => {
    const raws = Array.from({ length: 60 }, (_, i) => mockAlarm(dev(i), `g${i}`, { time: `2026-12-04 08:${String(i).padStart(2, '0')}:00` }))
    const r = ingestAlarms(emptyEngine(), raws, ctx())
    expect(sortedRows(r.state)).toHaveLength(MAX_ROWS)
    expect(r.state.alarms.g0).toBeUndefined()
    expect(r.state.alarms.g59).toBeDefined()
    expect(Object.keys(r.state.alarms)).toHaveLength(MAX_ROWS)
  })
  it('quitar alarmas limpia también la fila', () => {
    const r = ingestAlarms(emptyEngine(), [mockAlarm(dev(0), 'g1'), mockAlarm(dev(0), 'g2', { type: 801, stType: 801 })], ctx())
    expect(Object.keys(removeAlarms(r.state, ['g1']).alarms)).toEqual(['g2'])
    expect(sortedRows(removeAlarms(r.state, ['g1', 'g2']))).toHaveLength(0)
  })
  it('tolera lotes con datos rotos', () => {
    const r = ingestAlarms(emptyEngine(), [{} as never, { guid: '!!', DevIDNO: dev(0) }, mockAlarm(dev(0), 'ok', { Gps: null, time: 'basura' })], ctx())
    expect(Object.keys(r.state.alarms)).toEqual(['ok'])
  })
})

describe('buildRanking', () => {
  const entry = (id: number, level: number, score: number): RiskEntry => ({ id, idno: '', name: `P${id}`, level, maxLevel: level, score, company: '', lowCount: 0, midCount: 0, highCount: 0 })
  const map = new Map(vehicles.slice(0, 15).map((v) => [v.id, v]))
  const list = vehicles.slice(0, 15).map((v, i) => entry(v.id, i % 2 ? 3 : 2, i))
  it('filtra por nivel, ordena por puntaje y deja los 10 primeros', () => {
    const r = buildRanking(list, { kind: 'vehicle', level: 3, title: '' }, map, false)
    expect(r.every((e) => e.level === 3)).toBe(true)
    expect(r.map((e) => e.score)).toEqual([...r.map((e) => e.score)].sort((a, b) => b - a))
    expect(r.length).toBeLessThanOrEqual(10)
  })
  it('el interruptor En línea quita los vehículos fuera de línea', () => {
    const online = buildRanking(list, { kind: 'vehicle', level: 3, title: '' }, map, true)
    expect(online.every((e) => map.get(e.id)!.live.online)).toBe(true)
  })
})
