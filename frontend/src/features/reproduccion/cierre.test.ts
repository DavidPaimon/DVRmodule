import { describe, expect, it } from 'vitest'
import { normalizeTrackPage } from './track/normalize'
import { DEFAULT_LINES, parseLineStyle, parseSettings, serializeLineStyle, serializeSettings, validateSettings, DEFAULT_SETTINGS } from './track/trackSettings'
import { EMPTY_RANGE, lineOptions, markPoint, rangeError } from './track/lineRange'
import { accOffNotice, flowLimitReached, isJt1078, supportsTrack, supportsVideoReplay } from './lib/vehicleRules'
import { ARM_TYPES, buildHandlePayload, faceImage, normalizeEvidenceRow, validateHandle, type HandleForm } from './evidence/api'
import { mediaPending } from './evidence/EvidenceDetail'
import { alarmWindow } from './track/AlarmTrack'
import { normalizeSavedTasks } from './api/media'
import { savedToMediaFile } from './video/SavedTasks'
import { ftpTaskParams } from './api/cpp'
import { startDelay } from './video/MultiChannel'

describe('coordenadas reales (standardStatus.js)', () => {
  it('lng/lat crudos van en millonésimas y mlng/mlat en grados', () => {
    const p = normalizeTrackPage([{ id: 'D', gt: '2026-01-10 08:00:00', lat: 500000, lng: -74100000, mlat: 4.61, mlng: -74.11 }])[0]!
    expect(p.lat).toBeCloseTo(0.5, 6)
    expect(p.lng).toBeCloseTo(-74.1, 6)
    expect([p.mapLat, p.mapLng]).toEqual([4.61, -74.11])
  })
  it('sin mlat/mlng dibuja con lat/lng convertidos', () => {
    const p = normalizeTrackPage([{ id: 'D', lat: 4600000, lng: -74100000 }])[0]!
    expect([p.mapLat, p.mapLng]).toEqual([4.6, -74.1])
  })
})

describe('ajustes del recorrido (settingPlus)', () => {
  it('lee y escribe el estilo de línea 1_hex-w$3_hex$4_hex-w$5_hex', () => {
    const l = parseLineStyle('1_ff0000-5$3_00ff00$4_0000ff-2$5_aaaaaa')
    expect(l.normal).toEqual({ color: 'ff0000', weight: 5 })
    expect(l.resend).toMatchObject({ color: '00ff00', custom: false })
    expect(l.empty).toMatchObject({ color: '0000ff', weight: 2, custom: true })
    expect(serializeLineStyle(l)).toBe('1_ff0000-5$3_00ff00$4_0000ff-2$5_aaaaaa')
    expect(parseLineStyle('basura').normal).toEqual(DEFAULT_LINES.normal)
  })
  it('ida y vuelta de filterParam/showType/alarmTypes y validación de alarmas', () => {
    const s = { ...DEFAULT_SETTINGS, filterParam: 5, showType: 7, parkTime: 30, alarmTypes: ['49', '11'] }
    expect(parseSettings(serializeSettings(s))).toMatchObject({ filterParam: 5, showType: 7, parkTime: 30, alarmTypes: ['49', '11'] })
    expect(validateSettings({ ...s, alarmTypes: [] })).toMatch(/al menos un tipo/)
    expect(validateSettings({ ...s, showType: 3, alarmTypes: [] })).toBeNull()
    expect(parseSettings('{no json').filterParam).toBe(0)
  })
})

describe('tramo desde/hasta aquí', () => {
  it('primer punto solo inicio, último solo fin, y respeta el orden', () => {
    expect(lineOptions(EMPTY_RANGE, 0, 10)).toEqual({ start: true, end: false })
    expect(lineOptions(EMPTY_RANGE, 9, 10)).toEqual({ start: false, end: true })
    expect(lineOptions({ start: 4, end: null }, 2, 10)).toEqual({ start: true, end: false })
    expect(lineOptions({ start: 2, end: 6 }, 8, 10)).toEqual({ start: false, end: true })
  })
  it('marcar el mismo punto libera el otro extremo; inicio>=fin es error', () => {
    expect(markPoint({ start: 3, end: 5 }, 'start', 5)).toEqual({ start: 5, end: null })
    expect(rangeError({ start: 5, end: 3 })).toMatch(/anterior/)
    expect(rangeError({ start: 2, end: 3 })).toBeNull()
  })
})

describe('reglas por vehículo', () => {
  it('privilegio por dígito (2 recorrido, 3 reproducción); desconocido no bloquea', () => {
    expect(supportsTrack({ privilege: '1,3' })).toBe(false)
    expect(supportsTrack({ privilege: '1,2' })).toBe(true)
    expect(supportsVideoReplay({ pvg: '2' })).toBe(false)
    expect(supportsVideoReplay({})).toBe(true)
  })
  it('ACC apagado solo avisa con equipo en línea', () => {
    expect(accOffNotice({ online: true, acc: false })).toBe(true)
    expect(accOffNotice({ online: false, acc: false })).toBe(false)
    expect(accOffNotice({ online: true, acc: null })).toBe(false)
  })
  it('límite de datos: s2 bit 9 u 11, red móvil, límite configurado y solo archivos del equipo', () => {
    const dev = { s2: 2 ** 9, network: 3 }
    expect(flowLimitReached(dev, { flowLimitType: 1 }, 1)).toBe(true)
    expect(flowLimitReached(dev, { flowLimitType: 1 }, 2)).toBe(false)
    expect(flowLimitReached(dev, { flowLimitType: 0 }, 1)).toBe(false)
    expect(flowLimitReached({ s2: 2 ** 9, network: 1 }, { flowLimitType: 1 }, 1)).toBe(false)
    expect(flowLimitReached({ s2: 2 ** 11, network: 0 }, { flowLimitType: 1 }, 1)).toBe(true)
  })
  it('JT1078: protocolo 6 y factoryDevType&0xFF = 3', () => {
    expect(isJt1078(6, 0x103)).toBe(true)
    expect(isJt1078(6, 2)).toBe(false)
    expect(isJt1078(5, 3)).toBe(false)
  })
  it('multicanal: 5 s entre canales solo en JT1078', () => {
    expect([0, 1, 2].map((i) => startDelay(i, true))).toEqual([0, 5000, 10000])
    expect(startDelay(2, false)).toBe(0)
  })
})

describe('evidencias reales', () => {
  it('armType por página: identificación, operación y equipos', () => {
    expect(ARM_TYPES.operation).toEqual(['512', '513', '514', '515', '523', '524'])
    expect(ARM_TYPES.equipment).toContain('522')
    expect(ARM_TYPES.driver).toContain('648')
  })
  it('identificación con param1/100 de similitud, armInfo y segunda imagen con _face.jpg', () => {
    const it = normalizeEvidenceRow({ guid: 'g', armType: 648, armInfo: 1, param1: 8765, param3: 10, imgInfo: 'a.jpg;b', bTimeStr: '2026-01-10 09:00:00', handleStatus: 1, handleuser: 'ana', driverId: 5 }, 'driver')!
    expect(it.identification).toMatchObject({ result: 1, similarity: 87.65, reasonCode: 10, captureImage: 'a.jpg', referenceImage: 'b_face.jpg', status: 1, handleUser: 'ana' })
    expect(it.handled).toBe(true)
    expect(faceImage('a;b.png')).toBe('b.png')
    expect(normalizeEvidenceRow({ guid: 'g', armType: 512, bTimeStr: '2026-01-10 09:00:00' }, 'operation')!.identification).toBeNull()
    expect(normalizeEvidenceRow({ armType: 1 }, 'driver')).toBeNull()
  })
  it('reintenta mientras faltan medios, solo durante 60 s', () => {
    const d = { expectedMedia: 3, receivedMedia: 1 }
    expect(mediaPending(d, 1000, 1000 + 59_000)).toBe(true)
    expect(mediaPending(d, 1000, 1000 + 61_000)).toBe(false)
    expect(mediaPending({ expectedMedia: 1, receivedMedia: 1 }, 1000, 1500)).toBe(false)
  })
  it('valida el diálogo de tramitación y arma el cuerpo de 2/124', () => {
    const f: HandleForm = { modules: [0, 1], tts: [1, 8], info: 'Aviso al conductor', way: 5, falseReason: '3', result: null }
    expect(validateHandle({ ...f, info: '' }).info).toBeDefined()
    expect(validateHandle({ ...f, way: null }).way).toBeDefined()
    expect(validateHandle({ ...f, falseReason: '' }).falseReason).toBeDefined()
    expect(validateHandle({ ...f, modules: [] }).modules).toBeDefined()
    expect(validateHandle(f)).toEqual({})
    const body = buildHandlePayload(f, [{ guid: 'G', devIdno: 'D', recId: '7', alarmType: '49', desc: 'Fatiga', timeMs: 1_700_000_000_500 }], 12)
    expect(body).toMatchObject({ HandleFlag: 3, TtsFlag: 9, HandleWay: 5, Result: 0, FalseArmReason: 'badweather', AccountID: 12, Types: '9|5|0|3|3' })
    expect((body.LIST as Array<Record<string, unknown>>)[0]).toMatchObject({ Guid: 'G', Time: 1_700_000_000, InfoID: '7' })
  })
})

describe('AlarmTrack y video', () => {
  it('ventana de 30 s antes y después', () => {
    const w = alarmWindow('2026-01-10 09:00:00', '2026-01-10 09:00:20')!
    expect(w.end.getTime() - w.begin.getTime()).toBe(80_000)
    expect(alarmWindow(null, null)).toBeNull()
  })
  it('tareas guardadas: campos reales y archivo reproducible', () => {
    const [t] = normalizeSavedTasks([{ id: 9, did: 'D', stu: 4, lab: 'x', vtp: 1, dtp: 1, chn: 2, len: 10, dph: '/a.mp4', fbtm: 1768032000000, fetm: 1768032300000, fbtmStr: 'a', fetmStr: 'b' }, { sin: 'id' }])
    expect(t).toMatchObject({ id: 9, devIdno: 'D', status: 4, channel: 2, videoType: 1, downloadType: 1 })
    const f = savedToMediaFile(t!, 2)!
    expect(f.loc).toBe(2)
    expect(f.end - f.beg).toBe(300)
    expect(savedToMediaFile({ ...t!, path: '' }, 2)).toBeNull()
  })
  it('tarea FTP: parámetros de 2/85 con TASKTYPE 3', () => {
    const p = ftpTaskParams({ devIdno: 'D', chn: 1, begin: new Date(2026, 0, 10, 8, 30, 15), end: new Date(2026, 0, 10, 9, 0, 0), arm1: 4, arm2: 0, res: 2, stream: 0, store: 1, netMask: 5 })
    expect(p).toMatchObject({ TASKTYPE: 3, CHN: 1, BEGMON: 1, BEGDAY: 10, BEGSEC: 8 * 3600 + 30 * 60 + 15, ENDSEC: 9 * 3600, NETMASK: 5, ARM1: 4 })
  })
})
