import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../../test/server'
import { ToastViewport } from '../../../shared/ui/Toast'
import { useAuth } from '../../auth/store'
import { md5 } from '../../cuenta/md5'
import { CaptureDialog } from './components/CaptureDialog'
import { CommandsDialog } from './components/CommandsDialog'
import { ParamsDialog } from './components/ParamsDialog'
import { PtzPanel } from './components/PtzPanel'
import { TtsDialog } from './components/TtsDialog'
import { resetCaptureRules, useCaptures } from './captures'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { videoHandlers } from './__mocks__/handlers'
import { makeVehicle, renderWithQuery, withCsrf } from './testUtils'

const v = makeVehicle()
const noop = () => {}
beforeEach(() => {
  withCsrf()
  resetCaptureRules()
  useCaptures.setState({ items: [] })
  useAuth.setState({ me: { account: 'admin', privileges: [], menu: [], flags: {}, serverVersion: 't' } as never })
})

describe('comandos de control', () => {
  it('confirma nombrando vehículo y efecto, envía una sola vez con doble clic y muestra el resultado por equipo', async () => {
    const calls: URL[] = []
    server.use(http.get('/api/gw/user/2/7', async ({ request }) => { calls.push(new URL(request.url)); await delay(50); return HttpResponse.json({ result: 0 }) }))
    render(<><CommandsDialog vehicle={v} open onClose={noop} /><ToastViewport /></>)
    await userEvent.selectOptions(screen.getByLabelText('Comando'), '5')
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'secreta')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comando' }))
    const dlg = await screen.findByRole('dialog', { name: 'Confirmar comando' })
    expect(within(dlg).getByText('ABC123')).toBeInTheDocument()
    expect(within(dlg).getByText(/Reinicia el equipo: pierde conexión/)).toBeInTheDocument()
    expect(within(dlg).getByText(/1 equipo/)).toBeInTheDocument()
    const btn = within(dlg).getByRole('button', { name: 'Reiniciar equipo' })
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(await within(dlg).findByRole('list', { name: 'Resultado por equipo' })).toHaveTextContent('DEV001: Correcto')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.searchParams.get('CtrlType')).toBe('5')
    expect(calls[0]!.searchParams.get('Usr')).toBe('admin')
    expect(calls[0]!.searchParams.get('Pwd')).toBe(md5('secreta'))
  })

  it('exige contraseña y no envía nada sin ella; 9/10 codifican el canal en los bits altos', async () => {
    const calls: URL[] = []
    server.use(http.get('/api/gw/user/2/7', ({ request }) => { calls.push(new URL(request.url)); return HttpResponse.json({ result: 0 }) }))
    render(<CommandsDialog vehicle={v} open onClose={noop} />)
    await userEvent.selectOptions(screen.getByLabelText('Comando'), '9')
    await userEvent.click(screen.getByLabelText('Canal 1 · Frontal'))
    await userEvent.click(screen.getByLabelText('Canal 3'))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comando' }))
    expect(screen.getByText(/Escribe tu contraseña/)).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comando' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar grabación' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.searchParams.get('CtrlType')).toBe(String((2 << 16) + 9))
  })

  it('grabación en varios canales: CtrlType lleva la SUMA de índices en los 16 bits altos (como el CMS real)', async () => {
    const calls: URL[] = []
    server.use(http.get('/api/gw/user/2/7', ({ request }) => { calls.push(new URL(request.url)); return HttpResponse.json({ result: 0 }) }))
    render(<CommandsDialog vehicle={v} open onClose={noop} initial="recording" />)
    expect(screen.getByRole('radio', { name: 'Grabación' })).toBeChecked()
    expect(screen.queryByRole('option', { name: 'Cortar combustible' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Canal 2 · Cabina'))
    await userEvent.click(screen.getByLabelText('Canal 3'))
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comando' }))
    const dlg = await screen.findByRole('dialog', { name: 'Confirmar comando' })
    expect(dlg).toHaveTextContent('CH1, CH2, CH3')
    await userEvent.click(within(dlg).getByRole('button', { name: 'Iniciar grabación' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.searchParams.get('CtrlType')).toBe(String(((0 + 1 + 2) << 16) + 9))
  })

  it('con GPS y video separados elige el equipo y el intervalo GPS va al equipo GPS', async () => {
    const calls: URL[] = []
    server.use(http.get('/api/gw/user/2/15', ({ request }) => { calls.push(new URL(request.url)); return HttpResponse.json({ result: 0 }) }))
    const two = makeVehicle({ devices: [{ id: 'VID1', sim: '', model: null, channels: 4, channelNames: [] }, { id: 'GPS1', sim: '', model: null, channels: 0, channelNames: [] }], devIdnos: ['VID1', 'GPS1'] })
    render(<CommandsDialog vehicle={two} open onClose={noop} />)
    expect(screen.getByLabelText('Equipo')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Configurar intervalo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Configurar intervalo' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.searchParams.get('DevIDNO')).toBe('GPS1')
    expect(calls[0]!.searchParams.get('Time')).toBe('60')
  })

  it('equipo fuera de línea (result 1) se informa por equipo', async () => {
    server.use(http.get('/api/gw/user/2/7', () => HttpResponse.json({ result: 1 })))
    render(<CommandsDialog vehicle={v} open onClose={noop} />)
    await userEvent.type(screen.getByLabelText('Tu contraseña'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comando' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cortar combustible' }))
    expect(await screen.findByText(/fuera de línea/)).toBeInTheDocument()
  })

  it('error del servidor y sesión: muestra mensaje útil', async () => {
    server.use(http.get('/api/gw/user/2/15', () => HttpResponse.json({ code: 'cms_error', message: 'Falla', cmsResult: 45 }, { status: 422 })))
    render(<CommandsDialog vehicle={v} open onClose={noop} />)
    await userEvent.clear(screen.getByLabelText('Segundos entre reportes'))
    await userEvent.type(screen.getByLabelText('Segundos entre reportes'), '5000')
    expect(screen.getByRole('button', { name: 'Configurar intervalo' })).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('Segundos entre reportes'))
    await userEvent.type(screen.getByLabelText('Segundos entre reportes'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Configurar intervalo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Configurar intervalo' }))
    expect(await screen.findByText(/no admite esta función/)).toBeInTheDocument()
  })
})

describe('TTS', () => {
  it('valida, confirma y envía POST /2/5 con bandera y texto codificado', async () => {
    let body: Record<string, unknown> = {}
    server.use(http.post('/api/gw/user/2/5', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ result: 0 }) }), ...monitoreoHandlers({ size: 3 }), ...videoHandlers().handlers)
    renderWithQuery(<TtsDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el mensaje')
    await userEvent.type(screen.getByLabelText('Mensaje'), 'Hola conductor')
    await userEvent.click(screen.getByLabelText('Urgente'))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    const dlg = await screen.findByRole('dialog', { name: 'Confirmar mensaje' })
    expect(dlg).toHaveTextContent('ABC123')
    await userEvent.click(within(dlg).getByRole('button', { name: 'Enviar mensaje' }))
    await waitFor(() => expect(body.DevIDNO).toBe('DEV001'))
    expect(body.Flag).toBe(9)
    expect(body.Text).toBe(encodeURIComponent('Hola conductor'))
    expect(body.vehiIdnos).toBe('ABC123')
  })
})

describe('TTS: reglas del CMS real', () => {
  it('quita los saltos de línea, escapa comillas, acepta hasta 1023 caracteres y sin tipo marcado manda 32768', async () => {
    const h = videoHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    renderWithQuery(<TtsDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByLabelText('Voz (TTS)'))
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Línea 1\nDice "hola"' } })
    expect(screen.getByText(/Sin ningún tipo marcado/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar mensaje' })).getByRole('button', { name: 'Enviar mensaje' }))
    await waitFor(() => expect(h.state.commands.find((c) => c.path === 'user/2/5')).toBeDefined())
    const body = h.state.commands.find((c) => c.path === 'user/2/5')!.body as Record<string, unknown>
    expect(body.Flag).toBe(32768)
    expect(decodeURIComponent(String(body.Text))).toBe('Línea 1Dice \\"hola\\"')
  })

  it('1024 caracteres no se envían; 1023 sí se aceptan', async () => {
    server.use(...monitoreoHandlers({ size: 3 }), ...videoHandlers().handlers)
    renderWithQuery(<TtsDialog vehicle={v} open onClose={noop} />)
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'a'.repeat(1024) } })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect(screen.getByRole('alert')).toHaveTextContent('1023')
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'a'.repeat(1023) } })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect(await screen.findByRole('dialog', { name: 'Confirmar mensaje' })).toBeInTheDocument()
  })

  it('frases fijas: se listan, se insertan, se guardan al enviar y se eliminan con confirmación', async () => {
    const h = videoHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    renderWithQuery(<TtsDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Reduzca la velocidad' }))
    expect(screen.getByLabelText('Mensaje')).toHaveValue('Reduzca la velocidad')
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Nueva frase' } })
    await userEvent.click(screen.getByLabelText('Guardar como frase fija al enviar'))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar mensaje' })).getByRole('button', { name: 'Enviar mensaje' }))
    await waitFor(() => expect(h.state.phrases.map((p) => p.content)).toContain('Nueva frase'))
  })

  it('vehículo fuera de línea: no se envía y se informa', async () => {
    const h = videoHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    renderWithQuery(<TtsDialog vehicle={makeVehicle({}, false)} open onClose={noop} />)
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola' } })
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar mensaje' })).getByRole('button', { name: 'Enviar mensaje' }))
    expect(await screen.findByText(/fuera de línea, no se envió/)).toBeInTheDocument()
    expect(h.state.commands.some((c) => c.path === 'user/2/5')).toBe(false)
  })
})

describe('PTZ', () => {
  it('exige activar el control, mueve al pulsar y para al soltar; presets piden confirmación', async () => {
    const cmds: string[] = []
    server.use(http.post('/api/gw/gateway/2/9', ({ request }) => { const u = new URL(request.url); cmds.push(`${u.searchParams.get('Command')}:${u.searchParams.get('Param')}`); return HttpResponse.json({ result: 0 }) }))
    render(<PtzPanel vehicle={v} devIdno="DEV001" channel={0} channelLabel="Canal 1" playing />)
    expect(screen.getByRole('button', { name: 'Arriba' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Activar control de cámara' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Activar control' }))
    const up = await waitFor(() => { const b = screen.getByRole('button', { name: 'Arriba' }); expect(b).toBeEnabled(); return b })
    fireEvent.pointerDown(up)
    fireEvent.pointerDown(up)
    fireEvent.pointerUp(up)
    await waitFor(() => expect(cmds).toEqual(['2:0', '19:0']))
    await userEvent.click(screen.getByText(/Más opciones/))
    await userEvent.clear(screen.getByLabelText(/Número de punto/))
    await userEvent.type(screen.getByLabelText(/Número de punto/), '7')
    await userEvent.click(screen.getByRole('button', { name: 'Borrar punto' }))
    expect(cmds).toHaveLength(2)
    const dlg = await screen.findByRole('dialog', { name: 'Borrar punto preestablecido' })
    await userEvent.click(within(dlg).getByRole('button', { name: 'Borrar punto' }))
    await waitFor(() => expect(cmds).toContain('23:7'))
  })

  it('sin video en vivo todo queda deshabilitado con explicación', () => {
    render(<PtzPanel vehicle={v} devIdno="DEV001" channel={0} channelLabel="Canal 1" playing={false} />)
    expect(screen.getByText(/Abre el video de este canal/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Parar movimiento' })).toBeDisabled()
  })

  it('color: confirma y envía /2/50 con los valores', async () => {
    let q: URLSearchParams | undefined
    server.use(http.post('/api/gw/gateway/2/50', ({ request }) => { q = new URL(request.url).searchParams; return HttpResponse.json({ result: 0 }) }))
    render(<PtzPanel vehicle={v} devIdno="DEV001" channel={1} channelLabel="Canal 2" playing />)
    await userEvent.click(screen.getByText(/Más opciones/))
    fireEvent.change(screen.getByLabelText('Brillo (valor)'), { target: { value: '200' } })
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar color' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Aplicar color de video' })).getByRole('button', { name: 'Aplicar color' }))
    await waitFor(() => expect(q?.get('Brightness')).toBe('200'))
    expect(q?.get('Chn')).toBe('1')
    expect(q?.get('Constract')).toBe('0')
  })
})

describe('captura', () => {
  it('captura y la guarda en la lista de archivos', async () => {
    server.use(http.get('/api/gw/storage/3/5', () => HttpResponse.json({ result: 0, FILESTIME: 1700000000, FPATH: '/x/a.jpg', FOFFSET: '0', FLENGTH: '1234' })))
    render(<CaptureDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByRole('button', { name: 'Capturar imagen' }))
    const dlg = await screen.findByRole('dialog', { name: 'Confirmar captura' })
    await userEvent.click(within(dlg).getByRole('button', { name: 'Capturar imagen' }))
    await waitFor(() => expect(useCaptures.getState().items).toHaveLength(1))
    expect(useCaptures.getState().items[0]).toMatchObject({ path: '/x/a.jpg', length: 1234, channel: 0 })
  })

  it('fuera de línea: no permite capturar', () => {
    render(<CaptureDialog vehicle={makeVehicle({}, false)} open onClose={noop} />)
    expect(screen.getByRole('button', { name: 'Capturar imagen' })).toBeDisabled()
  })

  it('error del equipo se muestra y no agrega archivo', async () => {
    server.use(http.get('/api/gw/storage/3/5', () => HttpResponse.json({ result: 23 })))
    render(<CaptureDialog vehicle={v} open onClose={noop} />)
    await userEvent.click(screen.getByRole('button', { name: 'Capturar imagen' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar captura' })).getByRole('button', { name: 'Capturar imagen' }))
    expect(await screen.findByText(/fuera de línea/)).toBeInTheDocument()
    expect(useCaptures.getState().items).toHaveLength(0)
  })
})

describe('reglas de captura', () => {
  it('máximo 3 simultáneas por canal y bloqueo de 90 s tras un fallo', async () => {
    const { beginCapture, lockChannel } = await import('./captures')
    const a = [1, 2, 3].map(() => beginCapture('D', 0, 0))
    expect(a.every((x) => x.ok)).toBe(true)
    expect(beginCapture('D', 0, 0)).toMatchObject({ ok: false })
    expect(beginCapture('D', 1, 0)).toMatchObject({ ok: true })
    lockChannel('D', 2, 0)
    expect(beginCapture('D', 2, 89_000)).toMatchObject({ ok: false })
    expect(beginCapture('D', 2, 91_000)).toMatchObject({ ok: true })
  })
})

describe('parámetros 808/905', () => {
  it('lee (confirmado), rellena, valida y escribe solo lo marcado con claves anidadas', async () => {
    let writeQ: URLSearchParams | undefined
    let writeBody: unknown
    server.use(
      http.post('/api/gw/user/2/74', async ({ request }) => {
        const q = new URL(request.url).searchParams
        if (q.get('Command') === '33028') return HttpResponse.json({ result: 0, '129': 44, '131': 'XYZ789' })
        writeQ = q
        writeBody = await request.json()
        return HttpResponse.json({ result: 0 })
      }),
    )
    server.use(...monitoreoHandlers({ size: 3 }))
    renderWithQuery(<><ParamsDialog vehicle={v} open onClose={noop} /><ToastViewport /></>)
    await userEvent.click(screen.getByRole('button', { name: 'Leer del equipo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Leer parámetros' }))
    await waitFor(() => expect(screen.getByLabelText('ID provincial')).toHaveValue('44'))
    expect(screen.getByRole('button', { name: /Enviar 0 parámetros/ })).toBeDisabled()
    await userEvent.clear(screen.getByLabelText('ID provincial'))
    await userEvent.type(screen.getByLabelText('ID provincial'), '70000')
    await userEvent.click(screen.getByRole('button', { name: /Enviar 1 parámetro/ }))
    expect(screen.getByText(/Debe ser como máximo 65535/)).toBeInTheDocument()
    expect(writeBody).toBeUndefined()
    await userEvent.clear(screen.getByLabelText('ID provincial'))
    await userEvent.type(screen.getByLabelText('ID provincial'), '12')
    await userEvent.click(screen.getByRole('button', { name: /Enviar 1 parámetro/ }))
    const dlg = await screen.findByRole('dialog', { name: 'Enviar parámetros al equipo' })
    expect(dlg).toHaveTextContent('ABC123')
    await userEvent.click(within(dlg).getByRole('button', { name: 'Enviar parámetros' }))
    await waitFor(() => expect(writeBody).toEqual({ '129': 12 }))
    expect(writeQ?.get('DevIDNO')).toBe('DEV001')
  })

  it('905 escribe con el id del vehículo', async () => {
    let q: URLSearchParams | undefined
    server.use(http.post('/api/gw/user/2/74', ({ request }) => { q = new URL(request.url).searchParams; return HttpResponse.json({ result: 0 }) }))
    server.use(...monitoreoHandlers({ size: 3 }))
    renderWithQuery(<ParamsDialog vehicle={v} open onClose={noop} />)
    await userEvent.selectOptions(screen.getByLabelText('Protocolo del equipo'), '905')
    const first = screen.getAllByLabelText(/Enviar /, { selector: 'input[type=checkbox]' })[0]!
    await userEvent.click(first)
    await userEvent.type(document.querySelector<HTMLInputElement>('input[type=text], input:not([type])')!, '5')
    await userEvent.click(screen.getByRole('button', { name: /Enviar 1 parámetro/ }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Enviar parámetros al equipo' })).getByRole('button', { name: 'Enviar parámetros' }))
    await waitFor(() => expect(q?.get('DevIDNO')).toBe('77'))
  })
})
