import { describe, expect, it } from 'vitest'
import { ALARM_TYPES, alarmGroup, alarmLabel, alarmName, codesOfGroup, EVIDENCE_CATEGORY, parseAlarmCode, typeParam } from '../alarmTypes'
import { appealBlockReason, canAppeal, canAudit, canEditAppeal, canHandle, canTicket, handleText, ticketProblem } from '../rules'
import { formatDateTime, inputToServer, rangeFor, toServerString } from '../../../shared/lib/datetime'
import { changePct, per100km, periodError, pickRows, starLevel } from '../screens/portraitMath'
import { gradeErrors } from '../screens/portraitMath'

describe('catálogo de alarmas', () => {
  it('nombra por código, con nivel y sin texto chino', () => {
    expect(alarmName(618)).toBe('Fatiga')
    expect(alarmLabel(618)).toBe('Fatiga (nivel 1)')
    expect(alarmLabel('619')).toBe('Fatiga (nivel 2)')
    expect(alarmLabel(1200)).toBe('Fatiga (nivel 3)')
    expect(alarmName(6322)).toBe('Baja presión de neumático')
  })
  it('acepta tokens del árbol y devuelve respaldo legible para códigos desconocidos', () => {
    expect(parseAlarmCode('alarmLeaveType_600')).toBe(600)
    expect(alarmName('alarmType_839')).toBe('Objeto lanzado a la calzada')
    expect(alarmName(99999)).toBe('Alarma tipo 99999')
    expect(alarmName(undefined)).toBe('Alarma sin tipo')
  })
  it('agrupa y arma el parámetro type', () => {
    expect(alarmGroup(633)).toBe('bsd')
    expect(typeParam(codesOfGroup('tpms'))).toBe('632,6321,6322,6323')
    expect(ALARM_TYPES.every((t) => t.name && !/alarm_name/.test(t.name))).toBe(true)
    expect(Object.keys(EVIDENCE_CATEGORY)).toHaveLength(10)
  })
})

describe('reglas de negocio de alarmas', () => {
  const now = Date.now()
  it('manejar: solo sin procesar y sin apelación en curso', () => {
    expect(canHandle({ handleStatus: 0 })).toBe(true)
    expect(canHandle({ handleStatus: 8 })).toBe(false)
    expect(canHandle({ handleStatus: 0, approvalStatus: 2 })).toBe(false)
    expect(canHandle({ handleStatus: -1, approvalStatus: 3 })).toBe(true)
  })
  it('apelar: sin procesar, sin apelación previa y dentro de 48 h', () => {
    expect(canAppeal({ handleStatus: 0, createTime: now - 3_600_000 }, now)).toBe(true)
    expect(canAppeal({ handleStatus: 0, createTime: now - 49 * 3_600_000 }, now)).toBe(false)
    expect(appealBlockReason({ handleStatus: 0, createTime: now - 49 * 3_600_000 }, now)).toBe('Pasaron más de 48 horas')
    expect(canAppeal({ handleStatus: 0, approvalStatus: 2, createTime: now }, now)).toBe(false)
    expect(canAppeal({ handleStatus: 3, createTime: now }, now)).toBe(false)
  })
  it('ticket: ni falsos positivos ni alarmas con ticket; una sola placa', () => {
    expect(canTicket({ handleStatus: 0 })).toBe(true)
    expect(canTicket({ handleStatus: 5 })).toBe(false)
    expect(canTicket({ isGenerateTicket: 1 })).toBe(false)
    expect(ticketProblem([{ vehiId: 1 }, { vehiId: 2 }])).toMatch(/una sola placa/)
    expect(ticketProblem([{ vehiId: 1 }, { vehiId: 1 }])).toBeUndefined()
    expect(ticketProblem([{ vehiId: 1, isGenerateTicket: 1 }])).toMatch(/ya tiene ticket/)
    expect(ticketProblem([{ vehiId: 1, handleStatus: 5 }])).toMatch(/falsos positivos/)
  })
  it('auditoría y edición por estado; texto de manejo con motivo traducido', () => {
    expect(canAudit({ approvalStatus: 2 })).toBe(true)
    expect(canAudit({ approvalStatus: 4 })).toBe(false)
    expect(canEditAppeal({ approvalStatus: 1 })).toBe(true)
    expect(handleText({ handleStatus: 5, handleContent: '5&badweather' })).toBe('Mal clima')
    expect(handleText({ handleStatus: 8, handleContent: '8&Revisado' })).toBe('Revisado')
  })
})

describe('catálogo completo por código', () => {
  it('ningún tipo se llama «Alarma tipo N», ni marcador del CMS, ni texto en chino', () => {
    const bad = ALARM_TYPES.filter((t) => !t.name || /^Alarma tipo \d+$/.test(t.name) || /alarm_name|[\u4e00-\u9fff]/.test(t.name))
    expect(bad.map((t) => t.code)).toEqual([])
    expect(ALARM_TYPES.length).toBeGreaterThan(400)
  })
  it('traduce los códigos que solo existían en inglés', () => {
    expect(alarmLabel(1400)).toBe('Vuelco por colisión (nivel 1)')
    expect(alarmLabel(1403)).toBe('Peatones en intersección sin ceder (nivel 2)')
    expect(alarmName(1416)).toBe('Entrada o salida IO 1')
    expect(alarmLabel(1602)).toBe('Radar frontal (nivel 3)')
  })
})

describe('fechas', () => {
  it('formatea dd/mm/aaaa hh:mm y convierte al formato del CMS', () => {
    expect(formatDateTime('2026-12-04 09:05:00')).toBe('04/12/2026 09:05')
    expect(formatDateTime(undefined)).toBe('—')
    expect(inputToServer('2026-12-04T10:30')).toBe('2026-12-04 10:30:00')
    expect(inputToServer('2026-12-04T10:30', true)).toBe('2026-12-04 10:30:59')
    expect(toServerString(new Date(2026, 11, 4, 1, 2, 3))).toBe('2026-12-04 01:02:03')
  })
  it('rango de hoy abarca el día completo', () => {
    const r = rangeFor('today', new Date(2026, 11, 4, 15, 0))
    expect(r).toEqual({ begin: '2026-12-04T00:00', end: '2026-12-04T23:59' })
  })
})

describe('cálculos de retrato', () => {
  it('estrellas según la norma (100→5, 90→5, 80→4, <50→1)', () => {
    expect([100, 95, 90, 85, 75, 65, 55, 30].map(starLevel)).toEqual([5, 5, 5, 4, 3, 2, 1, 1])
  })
  it('variación, alarmas por 100 km y periodo', () => {
    expect(changePct(90, 80)).toBeCloseTo(12.5)
    expect(changePct(90, undefined)).toBeUndefined()
    expect(changePct(90, 0)).toBeUndefined()
    expect(per100km(5, 250)).toBe(2)
    expect(per100km(5, 0)).toBe(0)
    expect(periodError('0', '2026-01-01T00:00', '2026-03-01T00:00')).toMatch(/31 días/)
    expect(periodError('1', '2026-01-01T00:00', '2026-03-01T00:00')).toBeUndefined()
    expect(periodError('0', '2026-02-01T00:00', '2026-01-01T00:00')).toMatch(/anterior/)
    expect(pickRows({ x: 1, list: [{ a: 1 }] })).toEqual([{ a: 1 }])
  })
  it('norma: la deducción no puede superar el peso', () => {
    const rows = [{ id: 1, weights: 24, deduction: 2 }, { id: 2, weights: 10, deduction: 1 }]
    expect(gradeErrors(rows, { '1': '30', '2': '5', x: '1' })).toEqual({ '1': 'No puede superar el peso de la dimensión (24).' })
    expect(gradeErrors(rows, { '2': '' })['2']).toMatch(/número/)
    expect(gradeErrors(rows, { '2': '-1' })['2']).toMatch(/número/)
  })
})
