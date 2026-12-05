import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../../test/server'
import { useAuth } from '../../auth/store'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { videoHandlers } from './__mocks__/handlers'
import { SERVER_CODES, errorMessage, resultMessage } from './api/commandResult'
import { normalizeMediaReport } from './api/mediaReport'
import { chnParseSample } from './chnParse.fixture'
import { parseChnMap, resolveChannel } from './chnParse'
import { MediaReport } from './components/MediaReport'
import { ParamsDialog } from './components/ParamsDialog'
import { PollDialog } from './components/PollDialog'
import { VideoSettingsDialog } from './components/VideoSettingsDialog'
import { PARAMS_808 } from './params/catalog.generated'
import { bitsToMask, enrichCatalog, maskToBits } from './params/extras'
import { allFields, buildValues, validateField } from './params/values'
import { batchAt, buildQueue, nextBatchIndex, validatePoll, POLL_DEFAULTS } from './poll'
import { DEFAULT_PREFS, sanitizePrefs, useVideoPrefs } from './prefs'
import { makeVehicle, renderWithQuery, withCsrf } from './testUtils'

const noop = () => {}
const v = makeVehicle()
beforeEach(() => {
  withCsrf()
  useVideoPrefs.setState({ prefs: DEFAULT_PREFS })
  useAuth.setState({ me: { account: 'admin', privileges: [], menu: [], flags: {}, serverVersion: 't' } as never })
})

describe('códigos del servidor C++ (public.js real)', () => {
  it('traduce los códigos del servidor y distingue el 1 del control de vehículo', () => {
    expect(resultMessage(23)).toBe(SERVER_CODES[23])
    expect(resultMessage(45)).toMatch(/no admite/)
    expect(resultMessage(1)).toMatch(/error interno/)
    expect(resultMessage(1, { oneMeansOffline: true })).toBe(SERVER_CODES[23])
    expect(resultMessage(9999)).toMatch(/9999/)
    expect(resultMessage(undefined)).toMatch(/inesperada/)
    expect(errorMessage(new Error('x'))).toMatch(/No se pudo enviar/)
  })
})

describe('chnParse (remapeo de canales)', () => {
  it('lee «chnParse|4=10006:0;5=10006:1» y resuelve el canal real', () => {
    const m = parseChnMap(chnParseSample)
    expect([...m.entries()]).toEqual([[3, { devIdno: '10006', chn: 0 }], [4, { devIdno: '10006', chn: 1 }]])
    expect(resolveChannel(m, 'DEV', 3)).toEqual({ devIdno: '10006', chn: 0 })
    expect(resolveChannel(m, 'DEV', 0)).toEqual({ devIdno: 'DEV', chn: 0 })
  })
  it('tolera basura sin lanzar', () => {
    expect(parseChnMap(undefined).size).toBe(0)
    expect(parseChnMap('otra nota').size).toBe(0)
    expect(parseChnMap('chnParse|x=;0=a:1;2=:3;3=ok:-1;5=ok:2').size).toBe(1)
  })
})

describe('encuesta de video (lógica)', () => {
  const vs = [{ id: 1, devIdno: 'A', title: 'AAA', channels: 2 }, { id: 2, devIdno: 'B', title: 'BBB', channels: 4 }]
  it('arma la cola, omite canales inexistentes, pagina y respeta bucle', () => {
    const q = buildQueue(vs, [0, 1, 3])
    expect(q.map((t) => `${t.devIdno}${t.channel}`)).toEqual(['A0', 'A1', 'B0', 'B1', 'B3'])
    expect(batchAt(q, 2, 0, false).map((t) => t.devIdno + t.channel)).toEqual(['A0', 'A1'])
    expect(batchAt(q, 2, 2, false)).toHaveLength(1)
    expect(batchAt(q, 2, 3, false)).toEqual([])
    expect(batchAt(q, 2, 3, true)).toHaveLength(2)
    expect(nextBatchIndex(5, 2, 0, false)).toBe(1)
    expect(nextBatchIndex(5, 2, 2, false)).toBeNull()
    expect(nextBatchIndex(5, 2, 2, true)).toBe(0)
  })
  it('valida como el CMS: canal, vehículo, vacío/0 y mínimo 10 s', () => {
    expect(validatePoll({ ...POLL_DEFAULTS, channels: [] }, 2)).toMatch(/canal/)
    expect(validatePoll(POLL_DEFAULTS, 0)).toMatch(/vehículo/)
    expect(validatePoll({ ...POLL_DEFAULTS, seconds: 0 }, 1)).toMatch(/vacíos ni ser 0/)
    expect(validatePoll({ ...POLL_DEFAULTS, seconds: 9 }, 1)).toMatch(/10 segundos/)
    expect(validatePoll(POLL_DEFAULTS, 1)).toBeNull()
  })
  it('el diálogo pide vehículos y canal antes de iniciar', async () => {
    server.use(...monitoreoHandlers({ size: 3 }))
    renderWithQuery(<PollDialog open onClose={noop} />)
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar encuesta' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Elige al menos un vehículo')
    await userEvent.click(screen.getByLabelText('CH1'))
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar encuesta' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Elige al menos un canal')
  })
})

describe('parámetros de video (siteInfo)', () => {
  it('sanea lo guardado', () => {
    expect(sanitizePrefs({ stream: 0, speakMin: 3, videoMin: -1, accOffTip: false })).toEqual({ stream: 0, speakMin: 3, videoMin: 5, mainStreamOnBigScreen: false, accOffTip: false })
    expect(sanitizePrefs(null)).toEqual(DEFAULT_PREFS)
  })
  it('guarda en el navegador y sincroniza p1 (escucha) y p3 (video) como el CMS', async () => {
    const h = videoHandlers()
    server.use(...h.handlers)
    renderWithQuery(<VideoSettingsDialog open onClose={noop} />)
    fireEvent.change(screen.getByLabelText(/Cerrar el video solo tras/), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText(/Cerrar la escucha sola tras/), { target: { value: '3' } })
    await userEvent.selectOptions(screen.getByLabelText('Calidad al abrir video'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar parámetros' }))
    await waitFor(() => expect(h.state.prefs).toHaveLength(1))
    expect(h.state.prefs[0]).toEqual({ p1: '3', p3: '12' })
    expect(useVideoPrefs.getState().prefs).toMatchObject({ stream: 0, videoMin: 12, speakMin: 3 })
  })
  it('valor no numérico deshabilita guardar', async () => {
    renderWithQuery(<VideoSettingsDialog open onClose={noop} />)
    fireEvent.change(screen.getByLabelText(/Cerrar el video solo tras/), { target: { value: 'abc' } })
    expect(screen.getByRole('button', { name: 'Guardar parámetros' })).toBeDisabled()
  })
})

describe('catálogo de parámetros con lo real', () => {
  const tabs = enrichCatalog('808', PARAMS_808)
  const fields = allFields(tabs)
  it('los selects ya no quedan sin opciones y la frecuencia de cuadro suma 1 como el CMS (valor = id + 1)', () => {
    expect(fields.filter((f) => f.kind === 'select' && !f.options)).toEqual([])
    const fr = fields.find((f) => f.key === 'P117.P4')!
    expect(fr.options![0]).toEqual({ label: '1', value: 1 })
    expect(fr.options).toHaveLength(120)
    expect(fields.find((f) => f.key === '112')!.options![9]!.value).toBe(10)
  })
  it('«Personalizar…» admite 100-127 en codificación y resolución', () => {
    const f = fields.find((x) => x.key === 'P117.P1')!
    expect(f.custom).toEqual({ min: 100, max: 127 })
    expect(f.options!.map((o) => o.value)).toEqual([0, 1, 2])
    expect(validateField(f, '110')).toBeNull()
    expect(validateField(f, '99')).toMatch(/entre 100 y 127/)
    expect(validateField(f, '128')).toMatch(/entre 100 y 127/)
    expect(validateField(fields.find((x) => x.key === '112')!, '11')).toMatch(/opciones/)
  })
  it('los campos de varias casillas forman una máscara de bits (casilla 1 = bit 0)', () => {
    const m = fields.find((f) => f.key === '80')!
    expect(m.kind).toBe('multi')
    expect(m.bits!.length).toBe(31)
    expect(bitsToMask(new Set([0, 2]))).toBe(5)
    expect([...maskToBits(5, 31)]).toEqual([0, 2])
    expect(bitsToMask(new Set([30]))).toBe(2 ** 30)
    const r = buildValues(fields, { '80': '5', 'P117.P11': '3' }, new Set(['80', 'P117.P11']))
    expect(r.errors).toEqual({})
    expect(r.values).toEqual({ '80': 5, P117: { P11: 3 } })
  })
  it('el diálogo marca casillas, elige «Personalizar…» y envía solo lo marcado', async () => {
    const h = videoHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    renderWithQuery(<ParamsDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Máscaras y opciones múltiples' }))
    await userEvent.click(screen.getAllByLabelText('Emergencia')[0]!)
    await userEvent.click(screen.getByRole('button', { name: /Enviar 1 parámetro/ }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Enviar parámetros al equipo' })).getByRole('button', { name: 'Enviar parámetros' }))
    await waitFor(() => expect(h.state.commands.some((c) => c.path === 'user/2/74')).toBe(true))
    const w = h.state.commands.find((c) => c.path === 'user/2/74')!
    expect(w.query.Command).toBe('33027')
    expect(w.body).toEqual({ '80': 1 })
  })
})

describe('informe de medios (vehicleMediaFiles real)', () => {
  it('normaliza infos y paginación', () => {
    const p = normalizeMediaReport({ infos: [{ fileUrl: 'u', devIdno: 'D', channel: 2, fileType: 1, fileTimeStr: '2026-12-01 10:00:00', vehiIdno: 'ABC', alarmType: 11 }], pagination: { currentPage: 2, totalPages: 5 } })
    expect(p).toMatchObject({ totalPages: 5, page: 2 })
    expect(p.items[0]).toMatchObject({ channel: 2, fileType: 1, plate: 'ABC' })
    expect(normalizeMediaReport(null)).toEqual({ items: [], totalPages: 1, page: 1 })
  })
  it('consulta con los parámetros reales (filetype, vehiIdnos, 8 por página) y pagina', async () => {
    const h = videoHandlers({ media: [{ fileUrl: '', devIdno: 'DEV001', channel: 1, fileType: 0, fileTimeStr: '2026-12-01 10:00:00', vehiIdno: 'ABC123' }] })
    server.use(...h.handlers)
    renderWithQuery(<MediaReport vehicle={v} />)
    await userEvent.selectOptions(screen.getByLabelText('Origen'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Buscar medios' }))
    expect(await screen.findByText(/Página 1 de 2/)).toBeInTheDocument()
    const c = h.state.commands.find((x) => x.path === 'photoList')!
    expect(c.query).toMatchObject({ filetype: '1', vehiIdnos: 'ABC123', vehiIds: '77', pageRecords: '8', noPosition: '1', currentPage: '1' })
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(h.state.commands.filter((x) => x.path === 'photoList').some((x) => x.query.currentPage === '2')).toBe(true))
  })
  it('rango invertido no consulta', async () => {
    const h = videoHandlers()
    server.use(...h.handlers)
    renderWithQuery(<MediaReport vehicle={v} />)
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-02T10:00' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01T10:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Buscar medios' }))
    expect(screen.getByRole('alert')).toHaveTextContent('no puede ser posterior')
    expect(h.state.commands).toHaveLength(0)
  })
})

describe('comandos del terminal (2/74 real, doc 41)', () => {
  it('cada comando usa su Command real y el cuerpo de claves cortas', async () => {
    const { TERMINAL_COMMANDS, validateTerminal } = await import('./api/terminal')
    const by = Object.fromEntries(TERMINAL_COMMANDS.map((c) => [c.id, c]))
    expect(TERMINAL_COMMANDS.map((c) => c.command)).toEqual(expect.arrayContaining([33792, 33282, 34048, 33029, 35072, 34562, 33031, 36867, 35594, 35595, 33281]))
    expect(by.callback!.build({ Flag: '128', PHONE: '3001112222' })).toEqual({ Flag: 128, PHONE: '3001112222' })
    expect(by.transparent!.build({ CMT: '5', type: '2', content: 'AB12' })).toEqual({ CMT: 5, CMC_HEX: 'AB12' })
    expect(by.transparent!.build({ CMT: '5', type: '1', content: 'hola' })).toEqual({ CMT: 5, CMC: 'hola' })
    expect(by.centralOk!.method).toBe('GET')
    expect(validateTerminal(by.callback!, { Flag: '0', PHONE: '12a' }).PHONE).toMatch(/dígitos/)
    expect(validateTerminal(by.tracking!, { ATTR: '0', TIBT: '70000', POTR: '1' }).TIBT).toMatch(/entre 0 y 65535/)
    expect(validateTerminal(by.transparent!, { CMT: '1', type: '2', content: 'XYZ' }).content).toMatch(/Hexadecimal/)
  })
  it('el diálogo valida, confirma y envía POST 2/74 con Command y cuerpo', async () => {
    const { TerminalCommandsDialog } = await import('./components/TerminalCommandsDialog')
    const h = videoHandlers()
    server.use(...h.handlers)
    renderWithQuery(<TerminalCommandsDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Este campo es obligatorio.')).toBeInTheDocument()
    expect(h.state.commands).toHaveLength(0)
    await userEvent.type(screen.getByLabelText('Teléfono'), '3001112222')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar comando' })).getByRole('button', { name: /Llamada de retorno|Enviar comando/ }))
    await waitFor(() => expect(h.state.commands).toHaveLength(1))
    expect(h.state.commands[0]).toMatchObject({ path: 'user/2/74', query: { Command: '33792', DevIDNO: 'DEV001' }, body: { Flag: 0, PHONE: '3001112222' } })
  })
})
