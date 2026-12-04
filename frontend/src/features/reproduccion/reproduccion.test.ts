import { describe, expect, it } from 'vitest'
import { formatLocal, parseServerDate, quickRange, serverYmd, setServerUtcOffset, toServerString } from './lib/dates'
import { csvEscape, toCsv } from './lib/download'
import { analyzeMileage, applyDataFilter, computeSummary, deriveStops, detectLost, groupDriverSigns, mergeAlarms, speedBand } from './track/analysis'
import { normalizeMonthDays, normalizeTrackPage, normalizeTrackResponse } from './track/normalize'
import { stepTiming } from './track/usePlayer'
import { blocksInWindow, channelsOf, fileAt, fileCaps, normalizeMediaFiles } from './video/files'
import { mockTrackInfos } from './__mocks__/handlers'

const pts = normalizeTrackPage(mockTrackInfos(60, new Date(2026, 0, 10, 8).getTime()))

describe('fechas', () => {
  it('ida y vuelta servidor <-> local y formato dd/mm/aaaa hh:mm', () => {
    const d = parseServerDate('2026-01-10 08:05:09')!
    expect(formatLocal(d)).toBe('10/01/2026 08:05')
    expect(formatLocal(d, true)).toBe('10/01/2026 08:05:09')
    expect(toServerString(d)).toBe('2026-01-10 08:05:09')
  })
  it('con huso de servidor distinto convierte', () => {
    setServerUtcOffset(0)
    const d = parseServerDate('2026-01-10 12:00:00')!
    expect(d.toISOString()).toBe('2026-01-10T12:00:00.000Z')
    expect(toServerString(d)).toBe('2026-01-10 12:00:00')
    setServerUtcOffset(null)
  })
  it('rangos rápidos y año de 2 dígitos', () => {
    const now = new Date(2026, 0, 10, 15, 30)
    expect(quickRange('hour1', now).begin.getHours()).toBe(14)
    expect(formatLocal(quickRange('yesterday', now).begin)).toBe('09/01/2026 00:00')
    expect(serverYmd(new Date(2026, 0, 10, 1, 0, 5))).toEqual({ year: 26, mon: 1, day: 10, secOfDay: 3605 })
    expect(parseServerDate('basura')).toBeNull()
  })
})

describe('recorrido', () => {
  it('normaliza tolerando nulos y descarta registros sin id', () => {
    expect(normalizeTrackPage([null, {}, { id: 'D', gt: '2026-01-10 08:00:00', lat: 4600000, lng: -74100000, sp: 505 }])[0]).toMatchObject({ lat: 4.6, lng: -74.1, speed: 50.5 })
    expect(normalizeTrackPage(undefined)).toEqual([])
    expect(normalizeTrackResponse({ result: 2 }, 0).result).toBe(2)
  })
  it('paradas, resumen, alarmas y filtros', () => {
    const stops = deriveStops(pts, 30)
    expect(stops).toHaveLength(1)
    expect(stops[0]!.durationSec).toBe(90)
    const s = computeSummary(pts, stops)
    expect(s.count).toBe(60)
    expect(s.maxSpeed).toBeCloseTo(80)
    expect(s.parkedSec).toBe(90)
    expect(mergeAlarms(pts, '11')).toHaveLength(1)
    expect(applyDataFilter('speed', 'gte', 70, 0, pts, stops).pointRows.length).toBeGreaterThan(0)
    expect(applyDataFilter('park', 'gte', 60, 0, pts, stops).rows).toHaveLength(1)
    expect(detectLost(pts)).toHaveLength(0)
    expect(groupDriverSigns(pts)).toHaveLength(0)
  })
  it('kilometraje entre puntos valida el rango', () => {
    expect(analyzeMileage(pts, 5, 3)).toBeNull()
    expect(analyzeMileage(pts, 1, 61)).toBeNull()
    expect(analyzeMileage(pts, 1, 10)!.km).toBeCloseTo(0.9)
  })
  it('velocidad y temporización', () => {
    expect([0, 20, 60, 120].map(speedBand)).toEqual([0, 1, 2, 3])
    expect(stepTiming(4)).toEqual({ intervalMs: 1250, stride: 1 })
    expect(stepTiming(7).stride).toBe(4)
  })
  it('días del mes con datos', () => {
    const m = normalizeMonthDays({ infos: { trackGps: 0b101 }, mapDailyRun: { '2026-01-02': 12000 } }, '2026-01')
    expect([...m.days].sort()).toEqual([1, 2, 3])
    expect(m.km.get(2)).toBe(12)
  })
})

describe('video', () => {
  const files = normalizeMediaFiles(
    [
      { devIdno: 'D', chn: 0, year: 26, mon: 1, day: 10, beg: 36000, end: 36600, type: 1, loc: 1, file: 'a', len: 10 },
      { devIdno: 'D', chn: 0, year: 26, mon: 1, day: 10, beg: 85800, end: 87000, loc: 2, file: 'b', len: 10, stream: 1 },
      { chn: 1 },
    ],
    2,
  )
  it('normaliza y cruza medianoche', () => {
    expect(files).toHaveLength(2)
    expect(files[1]!.endMs - files[1]!.beginMs).toBe(1200_000)
    expect(new Date(files[1]!.endMs).getDate()).toBe(11)
  })
  it('bloques en ventana, archivo en instante y máscara de canales', () => {
    const win = [new Date(2026, 0, 10, 0).getTime(), new Date(2026, 0, 11, 0).getTime()] as const
    const b = blocksInWindow(files, win[0], win[1])
    expect(b).toHaveLength(2)
    expect(b[1]!.left + b[1]!.width).toBeLessThanOrEqual(1.0001)
    expect(fileAt(files, files[0]!.beginMs + 120_000)!.offsetSec).toBe(120)
    expect(fileAt(files, 0)).toBeNull()
    expect(channelsOf({ ...files[0]!, chn: 5, chnMask: 0b101 })).toEqual([0, 2])
  })
  it('acciones según ubicación, tipo y permisos', () => {
    expect(fileCaps(files[0]!, { isAdmin: true, canDelete: true })).toMatchObject({ segmentDownload: true, remark: false, remove: false })
    expect(fileCaps(files[1]!, { isAdmin: true, canDelete: true })).toMatchObject({ download: false, remove: true })
    expect(fileCaps(files[1]!, { isAdmin: false, canDelete: true }).remove).toBe(false)
  })
})

describe('csv', () => {
  it('escapa y neutraliza fórmulas', () => {
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('=CMD()')).toBe("'=CMD()")
    expect(toCsv(['x'], [[1]])).toContain('x\r\n1')
  })
})
