import { describe, expect, it } from 'vitest'
import { normalizeAlarmTrend, normalizeBasicPanel, normalizeHandleRate, normalizeInstrument, normalizeSummary, normalizeSupervision, normalizeTop, parseKeyAlarms, parsePairs, per100Km, regionStats, sumAlarms, dayLabel } from './normalize'

describe('normalizadores del tablero', () => {
  it('resumen: horas = segundos / 3600 y sin infos todo en cero', () => {
    expect(normalizeSummary({ infos: { vehiCount: 10, workTime: 5400 } })).toMatchObject({ vehicles: 10, workHours: 1.5, online: 0 })
    expect(normalizeSummary(undefined)).toMatchObject({ vehicles: 0, workHours: 0 })
  })
  it('panel básico: usa los nombres de «interrupción» con isRunStop', () => {
    expect(normalizeBasicPanel({ isRunStop: 1, normalVehi: 5, stopVehi: 2, payEndVehi: 1, infos: {} }).status.map((s) => s.label)).toEqual(['Normal', 'Interrupción', 'Servicio vencido'])
    const b = normalizeBasicPanel({ infos: { vehiStatus: [1, 2, 3, 4], alarmCount: [9] } })
    expect(b.status).toHaveLength(4)
    expect(b.alarmDistribution).toHaveLength(8)
    expect(b.alarmDistribution[0]!.value).toBe(9)
  })
  it('rankings: divisor y nulos', () => {
    expect(normalizeTop([{ vehiIdno: 'A', workTime: 7200 }, null, { vehiIdno: '', workTime: 'x' }], 'vehiIdno', 'workTime', 3600)).toEqual([{ label: 'A', value: 2 }, { label: '—', value: 0 }])
  })
  it('alarmas por 100 km: 0 si no hay kilometraje; 4 tipos + Otros', () => {
    expect(per100Km(5, 0)).toBe(0)
    expect(per100Km(5, 50)).toBe(10)
    const t = normalizeAlarmTrend({ interValDate: [1764547200000, 1764633600000], chartsData: [[{ licheng: 100, arm1_count: 10, arm2_count: 5, arm3_count: 4, arm4_count: 3, arm5_count: 2, arm6_count: 1 }], [{ licheng: 0, arm1_count: 9 }]] })
    expect(t.series).toHaveLength(5)
    expect(t.series.at(-1)!.label).toBe('Otros')
    expect(t.series[0]!.values).toEqual([10, 0])
    expect(t.days).toHaveLength(2)
  })
  it('tasa de procesamiento: ordena por fecha', () => {
    const r = normalizeHandleRate({ chartsData: { '2026-12-02': { alarmHandleRate: 100 }, '2026-12-01': { alarmHandleRate: 50 } } })
    expect(r.map((p) => p.rate)).toEqual([50, 100])
    expect(r[0]!.day).toBe('01/12')
  })
  it('panel AI: suma las 6 categorías', () => {
    expect(normalizeInstrument({ info: { adasCount: 1, dsmCount: 2, bsdCount: 3, fdCount: 4, spCount: 5, idcount: 6, handleRate: null } })).toMatchObject({ total: 21, handleRate: 0 })
  })
  it('supervisión: pares id_n, alarmas clave y tasas por región', () => {
    expect(parsePairs('11_5,49_2,x_1,,7_3')).toEqual({ 11: 5, 49: 2, 7: 3 })
    expect(parseKeyAlarms({ info: { dataValue: '11, 49,abc' } })).toEqual([11, 49])
    const b = normalizeSupervision({ totalCompany: 2, info: [{ rn: 'Norte', coms: [{ cn: 'A', vehSum: 10, vehOl: 5, alarm: '11_4,99_9' }, { cn: 'B', vehSum: 10, vehOl: 10 }] }] })
    expect(sumAlarms(b.companies[0]!.alarms, [11])).toBe(4)
    expect(sumAlarms(b.companies[0]!.alarms, [])).toBe(13)
    expect(regionStats(b, [11])).toEqual([{ region: 'Norte', vehicles: 20, online: 15, rate: 75, keyAlarms: 4 }])
    expect(normalizeSupervision(null).companies).toEqual([])
  })
  it('etiqueta de día', () => {
    expect(dayLabel('2026-12-04 00:00:00')).toBe('04/12')
    expect(dayLabel(null)).toBe('')
  })
})
