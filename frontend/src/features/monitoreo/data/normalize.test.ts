import { describe, expect, it } from 'vitest'
import { buildMockFleetResponse, buildMockStatusResponse } from '../__mocks__/fleet'
import { computeCounters, filterVehicles, DEFAULT_FILTERS, teamWithDescendants } from './filters'
import { bit, cardinal, deriveLive, mergeStatus, normalizeFleet, normalizeStatuses, toDegrees, toMonitorVehicles } from './normalize'
import { buildTreeRows } from '../fleet/treeRows'

const fleetRaw = {
  infos: [{ id: 2, name: 'EMPRESA A', parentId: 0, level: 1 }, { id: 5, name: 'Grupo 1', parentId: 2, level: 2 }, { id: 9, name: 'Huérfano', parentId: 777, level: 2 }],
  vehicles: [
    { id: 1, nm: 'AAA111', pid: 5, dl: [{ id: '0001', sim: '300', cc: 2, cn: 'CH1,CH2' }] },
    { id: 2, nm: 'BBB222', pid: 2, dl: [{ id: '0002' }, { id: '0003' }], status: 2 },
    { id: 3, nm: 'CCC333', pid: 999, dl: [] },
    { nm: 'sin id' },
  ],
}

describe('normalizeFleet', () => {
  it('arma empresa → grupo → vehículo y tolera datos raros', () => {
    const f = normalizeFleet(fleetRaw)
    expect(f.vehicles).toHaveLength(3)
    const [a, b, c] = f.vehicles
    expect(a).toMatchObject({ companyName: 'EMPRESA A', groupName: 'Grupo 1', devIdnos: ['0001'], channelNames: [] })
    expect(b).toMatchObject({ groupName: '', devIdnos: ['0002', '0003'], usageStatus: 2 })
    expect(c).toMatchObject({ teamName: 'Sin empresa', companyName: 'Sin empresa' })
    expect(f.teams.find((t) => t.id === 9)?.parentId).toBeNull()
  })
  it('acepta la forma de queryUserVehicle (companys/nm/pId)', () => {
    const f = normalizeFleet({ companys: [{ id: 3, nm: 'X', pId: 0 }], vehicles: [{ id: 1, nm: 'P', pid: 3, dl: [] }] })
    expect(f.vehicles[0]?.companyName).toBe('X')
  })
  it('respuestas vacías o no objeto no rompen', () => {
    expect(normalizeFleet(null)).toEqual({ teams: [], vehicles: [] })
    expect(normalizeFleet('x').vehicles).toEqual([])
  })
  it('la flota de ejemplo normaliza completa', () => {
    expect(normalizeFleet(buildMockFleetResponse({ size: 50 })).vehicles).toHaveLength(50)
  })
})

describe('estado', () => {
  it('convierte microgrados y descarta 0', () => {
    expect(toDegrees(7123456)).toBeCloseTo(7.123456)
    expect(toDegrees(-73.5)).toBe(-73.5)
    expect(toDegrees(0)).toBeNull()
    expect(toDegrees('x')).toBeNull()
  })
  it('bits y rumbo', () => {
    expect(bit(0b100, 2)).toBe(true)
    expect(bit(2 ** 40 + 1, 40)).toBe(true)
    expect(cardinal(0)).toBe('Norte')
    expect(cardinal(359)).toBe('Norte')
    expect(cardinal(90)).toBe('Este')
  })

  const fleet = normalizeFleet(fleetRaw)
  const st = (over: Record<string, unknown>) => normalizeStatuses({ status: [{ id: '0001', ol: 1, gt: '2026-12-04 10:00:00.123', lat: 7000000, lng: -73000000, s1: 3, sp: 450, hx: 90, ...over }] })
  const live = (over: Record<string, unknown>) => deriveLive(fleet.vehicles[0]!, st(over))

  it('prioridad: fuera de línea > sin GPS > alarma > movimiento > ralentí > parqueado', () => {
    expect(live({ ol: 0 }).state).toBe('offline')
    expect(live({ s1: 2 }).state).toBe('invalid')
    expect(live({ s1: 1 + 2 + 2 ** 14 }).state).toBe('alarm')
    expect(live({}).state).toBe('moving')
    expect(live({ sp: 0 }).state).toBe('idle')
    expect(live({ sp: 0, s1: 1 }).state).toBe('parked')
    expect(live({ sp: 100, s1: 1 + 2 + 2 ** 13 }).state).toBe('idle')
  })
  it('sin estado conocido = fuera de línea', () => {
    expect(deriveLive(fleet.vehicles[0]!, {}).state).toBe('offline')
  })
  it('recorta la hora a 19 caracteres y convierte velocidad a km/h', () => {
    const l = live({})
    expect(l.gpsTime).toBe('2026-12-04 10:00:00')
    expect(l.speedKmh).toBe(45)
    expect(l.acc).toBe(true)
  })
  it('vehículo inhabilitado o servicio vencido cuenta como alarma si está en línea', () => {
    const b = fleet.vehicles[1]! // usageStatus 2
    const s = normalizeStatuses({ status: [{ id: '0002', ol: 1, gt: '2026-12-04 10:00:00', lat: 7000000, lng: -73000000, s1: 3 }] })
    expect(deriveLive(b, s).alarms).toContain('Vehículo inhabilitado')
    const expired = { ...fleet.vehicles[0]!, serviceEnd: Date.now() - 3 * 86400_000 }
    expect(deriveLive(expired, st({})).alarms).toContain('Servicio vencido')
  })
  it('mezcla refresco solo-GPS sin perder lo demás', () => {
    const prev = normalizeStatuses({ status: [{ id: 'a', ol: 1, gt: '2026-12-04 10:00:00', lat: 1000000, lng: -1000000, s1: 3, ps: 'Calle 1', lc: 5000 }] })
    const next = normalizeStatuses({ status: [{ id: 'a', ol: 1, gt: '2026-12-04 10:00:10', lat: 2000000, lng: -2000000, s1: 3, sp: 100 }] })
    const m = mergeStatus(prev, next, true)
    expect(m.a).toMatchObject({ gpsTime: '2026-12-04 10:00:10', lat: 2, address: 'Calle 1', mileageKm: 5, speedKmh: 10 })
  })
  it('ignora filas sin id', () => {
    expect(Object.keys(normalizeStatuses({ status: [{ ol: 1 }, { id: 'x' }] }))).toEqual(['x'])
  })
})

describe('filtros, contadores y árbol', () => {
  const raw = buildMockFleetResponse({ size: 200 })
  const fleet = normalizeFleet(raw)
  const vehicles = toMonitorVehicles(fleet, normalizeStatuses(buildMockStatusResponse('*', { size: 200 })))

  it('contadores coinciden con el recuento por estado', () => {
    const c = computeCounters(vehicles)
    expect(c.total).toBe(200)
    expect(c.online + c.offline).toBe(200)
    expect(c.moving + c.idle + c.parked + c.invalid).toBe(c.online)
    expect(c.damaged).toBeLessThanOrEqual(c.offline)
    expect(c.onlineRate).toBeCloseTo((c.online / 200) * 100)
  })
  it('filtra por estado, ACC, grupo y búsqueda (sin acentos)', () => {
    const f = (p: object) => filterVehicles(vehicles, { ...DEFAULT_FILTERS, ...p }, fleet.teams)
    expect(f({ status: 'offline' }).every((v) => !v.live.online)).toBe(true)
    expect(f({ status: 'alarm' }).every((v) => v.live.alarms.length > 0)).toBe(true)
    expect(f({ acc: 'on' }).every((v) => v.live.acc === true)).toBe(true)
    expect(f({ acc: 'off' }).every((v) => v.live.acc === false)).toBe(true)
    const group = fleet.teams.find((t) => t.name === 'Bucaramanga')!
    expect(f({ teamId: group.id }).every((v) => v.teamId === group.id)).toBe(true)
    const company = f({ teamId: 2 })
    expect(company.length).toBeGreaterThan(f({ teamId: group.id }).length)
    expect(teamWithDescendants(fleet.teams, 2).has(group.id)).toBe(true)
    const plate = vehicles[0]!.plate
    expect(f({ query: plate.toLowerCase() }).map((v) => v.plate)).toContain(plate)
    expect(f({ query: 'zzzz-no-existe' })).toHaveLength(0)
  })
  it('el árbol cuenta en línea/total por equipo y respeta expansión', () => {
    const collapsed = buildTreeRows(fleet.teams, vehicles, new Set(), false)
    expect(collapsed.every((r) => r.kind === 'team')).toBe(true)
    const root = collapsed.find((r) => r.kind === 'team' && r.team.id === 2)
    expect(root && root.kind === 'team' && root.total).toBe(vehicles.filter((v) => v.companyId === 2).length)
    const open = buildTreeRows(fleet.teams, vehicles, new Set([2]), false)
    expect(open.some((r) => r.kind === 'team' && r.depth === 1)).toBe(true)
    const forced = buildTreeRows(fleet.teams, vehicles.filter((v) => v.companyId === 12), new Set(), true)
    expect(forced.some((r) => r.kind === 'team' && r.team.id === 2)).toBe(false)
    expect(forced.filter((r) => r.kind === 'vehicle').length).toBe(vehicles.filter((v) => v.companyId === 12).length)
  })
})
