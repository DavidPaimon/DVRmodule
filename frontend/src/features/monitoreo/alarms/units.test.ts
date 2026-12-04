import { describe, expect, it } from 'vitest'
import { attachmentSource } from './attachments'
import { alarmTypeText, categoryOf, startTypeOf, typeInfo } from './catalog/catalog'
import { CATALOG_ROWS } from './catalog/catalog.generated'
import { deriveAlarmConfig, parseCsv } from './config'
import { buildHandlePayload, EMPTY_FORM, SIGN, validateHandle } from './handle'
import { evaluateLinkage } from './linkage'
import { normalizeAlarm, normalizeAlarmResponse } from './normalize'
import { formatDateTime, toEpochSeconds } from './time'
import type { AlarmEvent } from './types'

describe('catálogo', () => {
  it('se generó desde el doc 13 y traduce tipos conocidos', () => {
    expect(CATALOG_ROWS.length).toBeGreaterThan(800)
    expect(alarmTypeText(7).text).toContain('contraseña')
    expect(typeInfo(11)).not.toBeNull()
    expect(alarmTypeText(999999).en).toBe(true)
    expect(startTypeOf(61)).toBe(11)
  })
  it('clasifica por tabla', () => {
    expect(categoryOf(11)).toEqual({ main: 'speed', sub: 'overSpeedBase' })
    expect(categoryOf(27).main).toBe('fence')
    expect(categoryOf(49).main).toBe('fatigue')
    expect(categoryOf(7).main).toBe('other')
    expect(categoryOf(1429).main).toBe('safety')
  })
})

describe('normalizeAlarm', () => {
  it('tolera nulos y detecta inicio/fin y GPS inválido', () => {
    expect(normalizeAlarm(null)).toBeNull()
    expect(normalizeAlarm({ DevIDNO: 'D' })).toBeNull()
    const a = normalizeAlarm({ DevIDNO: 'D', type: 61, stType: 11, guid: 'a b!c', Gps: { mlat: 0, mlng: 0 } })
    expect(a?.isStart).toBe(false)
    expect(a?.guid).toBe('abc')
    expect(a?.gps.valid).toBe(false)
    expect(normalizeAlarmResponse({ alarmlist: [1], more: '2' })).toEqual({ alarms: [1], more: 2 })
    expect(normalizeAlarmResponse(undefined)).toEqual({ alarms: [], more: 0 })
  })
})

describe('tiempo', () => {
  it('formatea dd/mm/aaaa hh:mm y epoch', () => {
    expect(formatDateTime('2026-12-04 09:05:33')).toBe('04/12/2026 09:05')
    expect(formatDateTime('basura')).toBe('—')
    expect(toEpochSeconds('2026-12-04 09:05:33')).toBe(Math.floor(new Date(2026, 11, 4, 9, 5, 33).getTime() / 1000))
  })
})

const ev = (o: Partial<AlarmEvent> = {}): AlarmEvent => ({
  guid: 'g1',
  devIdno: 'D1',
  stType: 11,
  start: { guid: 'g1', devIdno: 'D1', time: '2026-12-04 10:00:00', type: 11, stType: 11, info: 0, p1: 0, p2: 0, p3: 0, p4: 0, desc: 'x', img: '', mediaNum: 0, handled: false, handleContent: '', isStart: true, gps: { lat: 1, lng: 1, valid: true, time: null, speedKmh: 1, recId: 9, pk: 0, address: null }, company: '', cache: false, batch: 1 },
  end: null,
  handled: false,
  handleContent: '',
  handleWay: 0,
  rowKey: 'speed:1',
  batch: 1,
  ...o,
})

describe('atención', () => {
  it('valida como el original', () => {
    expect(validateHandle(EMPTY_FORM, 1)).toMatch(/Elige qué/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.message, content: '' }, 1)).toMatch(/vacío/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.message, content: 'a@b' }, 1)).toMatch(/caracteres/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.message, content: 'x'.repeat(241) }, 1)).toMatch(/240/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.handle, content: 'ok' }, 1)).toMatch(/método/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.handle, content: 'ok', way: 5 }, 1)).toMatch(/motivo/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.report }, 1)).toMatch(/resultado/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.clear }, 0)).toMatch(/al menos una/)
    expect(validateHandle({ ...EMPTY_FORM, sign: SIGN.clear }, 1)).toBeNull()
  })
  it('arma el cuerpo de 2/124', () => {
    const b = buildHandlePayload({ tts: 9, content: ' listo ', way: 5, falseReason: 'badweather', report: 0, sign: SIGN.message | SIGN.handle }, [ev(), ev({ guid: 'g2', start: null })], 42)
    expect(b.skipped).toBe(1)
    expect(b.payload).toMatchObject({ HandleFlag: 3, TtsFlag: 9, AccountID: 42, HandleInfo: 'listo', HandleWay: 5, Result: 0, FalseArmReason: 'badweather', Types: '9|5|0|3|badweather' })
    expect(b.payload.LIST[0]).toMatchObject({ Guid: 'g1', DevIDNO: 'D1', InfoID: 9, ArmType: 11, AccountID: 42 })
  })
})

describe('adjuntos y permisos', () => {
  it('traduce fsl al proxy y rechaza rutas raras', () => {
    const ok = attachmentSource('http://h/x?FPATH=%252Fdata%252Fa.jpg&FLENGTH=10&FOFFSET=2', 'image', 'D1')
    expect(ok?.src).toBe('/api/media/alarm-image?path=%2Fdata%2Fa.jpg&length=10&offset=2&name=a.jpg')
    expect(attachmentSource('http://h/x?FPATH=%2Fa%2F..%2Fb&FLENGTH=10', 'image', 'D1')).toBeNull()
    expect(attachmentSource('http://h/x', 'video', 'D1')).toBeNull()
    expect(attachmentSource('http://h/x?FPATH=%2Fv.mp4&FLENGTH=5', 'video', 'D1')?.src).toContain('/api/media/download?devIdno=D1')
  })
  it('deriva permisos y filtros del usuario', () => {
    expect([...parseCsv('1, 2,x')]).toEqual([1, 2])
    const c = deriveAlarmConfig({ account: 'a', privileges: [661, 680], menu: [], flags: { alarmShield: '8,9', protocol_: '-1' }, serverVersion: '' })
    expect(c.perms).toEqual({ canHandle: false, linkage: true, talkback: false, mask: false })
    expect(c.shield.has(9)).toBe(true)
    expect(c.enabledSafety).toBeNull()
  })
  it('linkage respeta habilitado y ventana horaria', () => {
    const fresh = [{ alarm: ev().start!, event: ev(), row: { vehicleId: 1 } as never }]
    const m = { type: 11, enabled: true, beginSec: 0, endSec: 86399, sound: true, soundName: '', followVehicle: true, previewVideo: true, channels: -1, recordSec: 0 }
    expect(evaluateLinkage(fresh, [m])).toMatchObject({ sound: true, followVehicleId: 1 })
    expect(evaluateLinkage(fresh, [{ ...m, enabled: false }]).sound).toBe(false)
    expect(evaluateLinkage(fresh, [{ ...m, beginSec: 100, endSec: 200 }], new Date(2026, 0, 1, 12)).sound).toBe(false)
  })
})
