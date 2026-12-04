import { describe, expect, it } from 'vitest'
import { formatEpoch, formatServerText, parseLocal, setServerOffsetMinutes, toServerParam } from '../../shared/lib/serverTime'
import { validateRange } from '../../shared/ui/dateRange'
import { normalizePage } from './api'
import { formatCell, humanizeKey, inferColumns } from './format'
import { buildParams } from './params'
import { reportByName } from './catalog'

describe('serverTime', () => {
  it('formatea instantes del CMS como dd/mm/aaaa hh:mm en hora local', () => {
    const ms = new Date(2026, 11, 3, 15, 4).getTime()
    expect(formatEpoch(ms)).toBe('03/12/2026 15:04')
    expect(formatEpoch(ms, false)).toBe('03/12/2026')
    expect(formatServerText('2026-12-03 15:04:59')).toBe('03/12/2026 15:04')
    expect(formatServerText('2026-12-03')).toBe('03/12/2026')
    expect(formatServerText('texto')).toBe('texto')
  })
  it('convierte los filtros a los parámetros del CMS', () => {
    expect(toServerParam('2026-12-03', 'date')).toBe('2026-12-03')
    expect(toServerParam('2026-12-03T08:30', 'datetime', 'start')).toBe('2026-12-03 08:30:00')
    expect(toServerParam('2026-12-03T08:30', 'datetime', 'end')).toBe('2026-12-03 08:30:59')
    expect(toServerParam('2026-12', 'month')).toBe('2026-12')
  })
  it('aplica el desfase del servidor si se configura', () => {
    const local = parseLocal('2026-12-03T10:00')!
    setServerOffsetMinutes(local.getTimezoneOffset() * -1 + 60)
    expect(toServerParam('2026-12-03T10:00', 'datetime')).toBe('2026-12-03 11:00:00')
    setServerOffsetMinutes(null)
  })
})

describe('validateRange', () => {
  it('acepta, rechaza y limita', () => {
    expect(validateRange({ from: '2026-12-01', to: '2026-12-07' }, 'date', 7)).toBeUndefined()
    expect(validateRange({ from: '2026-12-01', to: '2026-12-08' }, 'date', 7)).toMatch(/7 días/)
    expect(validateRange({ from: '2026-12-02', to: '2026-12-01' }, 'date')).toMatch(/posterior/)
    expect(validateRange({ from: '', to: '2026-12-01' }, 'date')).toMatch(/Indica/)
    expect(validateRange({ from: '2026-12-01T00:00', to: '2026-12-08T00:00' }, 'datetime', 7)).toBeUndefined()
    expect(validateRange({ from: '2026-12-01T00:00', to: '2026-12-08T00:01' }, 'datetime', 7)).toMatch(/7 días/)
  })
})

describe('normalizePage y celdas', () => {
  it('lee ambas formas de respuesta', () => {
    expect(normalizePage({ infos: [{ a: 1 }], pagination: { totalRecords: 31, pageRecords: 10, totalPages: 4, currentPage: 2 } }, 2)).toMatchObject({ total: 31, totalPages: 4, page: 2 })
    expect(normalizePage({ rows: [{ a: 1 }, { a: 2 }], total: 2 }, 1)).toMatchObject({ total: 2, totalPages: 1 })
    expect(normalizePage({ infos: null, pagination: null }, 1)).toMatchObject({ rows: [], total: 0 })
    expect(normalizePage('x', 1).rows).toEqual([])
  })
  it('formatea celdas', () => {
    expect(formatCell('plateType', 2)).toBe('Amarillo')
    expect(formatCell('liCheng', 52_100)).toBe('52,1')
    expect(formatCell('x', null)).toBe('—')
    expect(formatCell('x', true)).toBe('Sí')
    expect(formatCell('startTime', new Date(2026, 11, 3, 9, 5).getTime())).toBe('03/12/2026 09:05')
    expect(formatCell('dateStr', '2026-12-03')).toBe('03/12/2026')
    expect(formatCell('startJingDu', -76_520_912)).toBe('-76.52091')
  })
  it('infiere columnas si el reporte no las declara', () => {
    expect(inferColumns([{ vehiIdno: 'A', alarmTime: 1, vehiId: 3, nested: { a: 1 } }]).map((c) => c.key)).toEqual(['vehiIdno', 'alarmTime'])
    expect(humanizeKey('alarmTimeStart')).toBe('Alarm time start')
  })
})

describe('buildParams', () => {
  const view = reportByName('licheng-dayMonth-detail')!.views[0]!
  it('envía todos los vehículos o la selección, y la empresa', () => {
    const all = buildParams(view, { from: '2026-12-01', to: '2026-12-02' }, { companyId: '', ids: [] })
    expect(JSON.parse(decodeURIComponent(String(all.json)))).toEqual({ vehiIdnos: '*' })
    const some = buildParams(view, { from: '2026-12-01', to: '2026-12-02' }, { companyId: '2', ids: [4, 5] })
    expect(JSON.parse(decodeURIComponent(String(some.json)))).toEqual({ vehiIdnos: '4,5' })
    expect(some.selCompanyId).toBe('2')
    expect(some.begintime).toBe('2026-12-01')
  })
})
