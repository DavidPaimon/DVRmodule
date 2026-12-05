import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../../test/server'
import { ListScreen } from '../engine/ListScreen'
import { CONFIGS } from '../screens/configs'
import { alarm, desktopViewport, GW_HANDLE, LEGACY_HANDLE, LIST, mockList, renderUi } from './harness'

const cfg = (k: string) => CONFIGS[k] as NonNullable<(typeof CONFIGS)[string]>
const APPEAL = '/api/rest/report/alarm_appeal'
const TICKET = '/api/cms/StandardReportTicketHandleAction_'

beforeEach(() => {
  desktopViewport()
  server.use(http.post(`${APPEAL}/getAlarmAppealByGuidStr`, () => HttpResponse.json({ result: 0, data: [] })))
})
afterEach(() => vi.restoreAllMocks())

async function openDetail(user: UserEvent, index = 0) {
  await user.click((await screen.findAllByRole('button', { name: 'Ver detalle' }))[index] as HTMLElement)
  return screen.getByRole('complementary', { name: 'Detalle' })
}

function captureWrites(url: string, response: () => Response | Promise<Response> = () => HttpResponse.json({ result: 0 })) {
  const bodies: Array<Record<string, unknown>> = []
  server.use(
    http.post(url, async ({ request }) => {
      bodies.push((await request.json()) as Record<string, unknown>)
      return response()
    }),
  )
  return bodies
}

const png = (name = 'foto.png', size = 10) => new File([new Uint8Array(size)], name, { type: 'image/png' })

describe('manejar alarma (gw user 2/124)', () => {
  async function openHandle(user: UserEvent) {
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Manejar alarma' }))
    return screen.getByRole('dialog', { name: 'Manejar alarma' })
  }
  const send = (dlg: HTMLElement) => within(dlg).getByRole('button', { name: 'Enviar' })

  it('valida antes de enviar', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige cómo se maneja la alarma.')
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Escribe el contenido del manejo.')
    await user.click(within(dlg).getByLabelText('Contenido'))
    await user.paste('x'.repeat(241))
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('hasta 240 caracteres')
    await user.clear(within(dlg).getByLabelText('Contenido'))
    await user.click(within(dlg).getByLabelText('Manejar la alarma'))
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige qué hacer')
    expect(writes).toHaveLength(0)
  })

  it('éxito: cuerpo real del comando, aviso y refresco', async () => {
    const list = mockList(LIST, [alarm({ recId: 55, armDesc: 'SBAC=0A' })])
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido'), 'Se llamó al conductor')
    await user.click(send(dlg))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({ HandleFlag: 2, TtsFlag: 0, AccountID: '7', HandleWay: 8, HandleInfo: 'Se llamó al conductor', Result: 0, Types: '0|8|0|2|' })
    const item = (writes[0]?.LIST as Array<Record<string, unknown>>)[0]
    expect(item).toMatchObject({ Guid: 'g1', DevIDNO: 'D1', InfoID: '55', ArmType: '618', ArmDesc: 'SBAC=0A', AccountID: '7' })
    expect(item?.Time).toBe(new Date('2026-12-04T10:00:00').getTime() / 1000)
    expect(await screen.findByText('Alarma enviada: Fatiga (nivel 1) de ABC123.')).toBeInTheDocument()
    await waitFor(() => expect(list.length).toBe(2))
  })

  it('falso positivo exige motivo y lo envía como FalseArmReason y en Types', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '5')
    await user.type(within(dlg).getByLabelText('Contenido'), 'Reflejo del sol')
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige el motivo')
    await user.selectOptions(within(dlg).getByLabelText('Motivo del falso positivo'), 'badweather')
    await user.click(send(dlg))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({ HandleWay: 5, FalseArmReason: 'badweather', Types: '0|5|0|2|3' })
  })

  it('mensaje al equipo y reporte: HandleFlag, TtsFlag y Result', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.click(within(dlg).getByLabelText('Enviar un mensaje al equipo'))
    await user.click(within(dlg).getByLabelText('Audio del equipo'))
    await user.click(within(dlg).getByLabelText('Urgente'))
    await user.click(within(dlg).getByLabelText('Informar a la plataforma superior'))
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '4')
    await user.type(within(dlg).getByLabelText('Contenido'), 'Atención')
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige el estado del reporte')
    await user.selectOptions(within(dlg).getByLabelText('Estado del reporte'), '3')
    await user.click(send(dlg))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({ HandleFlag: 7, TtsFlag: 9, HandleWay: 4, Result: 3, Types: '9|4|3|7|' })
  })

  it('sin privilegio 656 no ofrece mensajes; con 680 no ofrece manejar', async () => {
    mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />, { privileges: [158] })
    const dlg = await openHandle(user)
    expect(within(dlg).queryByLabelText('Enviar un mensaje al equipo')).not.toBeInTheDocument()
  })

  it('privilegio 680 oculta manejar y la selección en lote; sin 158 oculta apelar', async () => {
    mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />, { privileges: [680] })
    const aside = await openDetail(user)
    expect(within(aside).queryByRole('button', { name: 'Manejar alarma' })).not.toBeInTheDocument()
    expect(within(aside).queryByRole('button', { name: 'Apelar' })).not.toBeInTheDocument()
    expect(within(aside).getByRole('button', { name: 'Generar ticket' })).toBeInTheDocument()
  })

  it('error del servidor de comandos: muestra el motivo y no refresca', async () => {
    const list = mockList(LIST, [alarm()])
    captureWrites(GW_HANDLE, () => HttpResponse.json({ result: 7, message: 'Alarma bloqueada' }))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido'), 'ok')
    await user.click(send(dlg))
    expect(await within(dlg).findByText(/El servidor rechazó la operación\. Alarma bloqueada/)).toBeInTheDocument()
    expect(list).toHaveLength(1)
  })

  it('doble clic = una sola petición', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(GW_HANDLE, async () => {
      await new Promise((r) => setTimeout(r, 100))
      return HttpResponse.json({ result: 0 })
    })
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido'), 'ok')
    await user.dblClick(send(dlg))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toHaveLength(1)
  })

  it('lote: un solo envío con las manejables y sin las que tienen apelación en curso', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiIdno: 'AAA111' }), alarm({ guid: 'b', vehiIdno: 'BBB222' }), alarm({ guid: 'c', vehiIdno: 'CCC333', handleStatus: 8 }), alarm({ guid: 'd', vehiIdno: 'DDD444' })])
    server.use(http.post(`${APPEAL}/getAlarmAppealByGuidStr`, () => HttpResponse.json({ result: 0, data: [{ guid: 'b', approvalStatus: 2 }, { guid: 'd', approvalStatus: 3 }] })))
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findByText('AAA111')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Manejar seleccionadas (4)' }))
    const dlg = screen.getByRole('dialog', { name: 'Manejar 3 alarmas' })
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '4')
    await user.type(within(dlg).getByLabelText('Contenido'), 'Aviso')
    await user.click(within(dlg).getByRole('button', { name: 'Enviar 3 alarmas' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect((writes[0]?.LIST as Array<{ Guid: string }>).map((l) => l.Guid)).toEqual(['a', 'd'])
    expect(await screen.findByText(/Se enviaron 2 alarmas \(1 omitidas/)).toBeInTheDocument()
  })

  it('lote donde todas tienen apelación en curso: error y sin envío', async () => {
    mockList(LIST, [alarm({ guid: 'a' })])
    server.use(http.post(`${APPEAL}/getAlarmAppealByGuidStr`, () => HttpResponse.json({ result: 0, data: [{ guid: 'a', approvalStatus: 2 }] })))
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido'), 'x')
    await user.click(send(dlg))
    expect(await within(dlg).findByText(/apelación en curso/)).toBeInTheDocument()
    expect(writes).toHaveLength(0)
  })

  it('frases comunes: insertar, añadir y borrar; precarga el último mensaje', async () => {
    mockList(LIST, [alarm()])
    server.use(http.get('/api/cms/StandardTTSAction_getLastMsg', () => HttpResponse.json({ result: 0, infos: [{ type: 1, content: 'Último texto', types: '0|8|0|2|' }], listTTs: [{ id: 3, content: 'Llamar al conductor', type: 1 }] })))
    const added = captureWrites('/api/cms/StandardTTSAction_addFixedTtsInfo', () => HttpResponse.json({ result: 0, infos: 9 }))
    const removed: string[] = []
    server.use(http.get('/api/cms/StandardTTSAction_delFixedTtsInfo', ({ request }) => (removed.push(new URL(request.url).searchParams.get('ttsId') ?? ''), HttpResponse.json({ result: 0 }))))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await waitFor(() => expect(within(dlg).getByLabelText('Contenido')).toHaveValue('Último texto'))
    expect(within(dlg).getByLabelText('Cómo se maneja')).toHaveValue('8')
    await user.click(await within(dlg).findByText('Frases comunes (1)'))
    await user.click(within(dlg).getByRole('button', { name: 'Llamar al conductor' }))
    expect(within(dlg).getByLabelText('Contenido')).toHaveValue('Llamar al conductor')
    await user.type(within(dlg).getByLabelText('Nueva frase'), 'Reducir velocidad')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar frase' }))
    await waitFor(() => expect(added).toEqual([{ content: encodeURIComponent('Reducir velocidad'), type: 1 }]))
    await user.click(within(dlg).getByRole('button', { name: 'Eliminar la frase «Llamar al conductor»' }))
    await waitFor(() => expect(removed).toEqual(['3']))
  })

  it('adjunto del operador: rechaza tipos no permitidos y sube el válido antes de enviar', async () => {
    mockList(LIST, [alarm()])
    const hits: string[] = []
    server.use(http.post('/api/cms/StandardReportAlarmAction_uploadAlarmHandlingFileuq', ({ request }) => (hits.push(request.url), HttpResponse.json({ result: 0 }))))
    const writes = captureWrites(GW_HANDLE)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido'), 'ok')
    const input = within(dlg).getByLabelText(/Adjunto del operador/)
    await user.upload(input, new File(['x'], 'virus.exe'))
    await user.click(send(dlg))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('tipo no permitido')
    expect(hits).toHaveLength(0)
    await user.upload(input, new File(['hola'], 'nota.txt', { type: 'text/plain' }))
    await user.click(send(dlg))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(hits).toHaveLength(1)
  })

  it('pedir adjunto al equipo (gateway 2/112) solo con adjuntos y código de equipo', async () => {
    mockList(LIST, [alarm({ imgInfo: 2, armDesc: 'SBAC=0A1B' }), alarm({ guid: 'g2', vehiIdno: 'NOP999', imgInfo: 0, armDesc: 'SBAC=0A1B' })])
    const writes = captureWrites('/api/gw/gateway/2/112')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const second = await openDetail(user, 1)
    expect(within(second).getByRole('button', { name: 'Pedir adjunto al equipo' })).toBeDisabled()
    const aside = await openDetail(user, 0)
    await user.click(within(aside).getByRole('button', { name: 'Pedir adjunto al equipo' }))
    const dlg = screen.getByRole('dialog', { name: 'Pedir adjunto al equipo' })
    await user.click(within(dlg).getByRole('button', { name: 'Pedir adjunto' }))
    await waitFor(() => expect(writes).toEqual([{ DevIDNO: 'D1', Guid: 'g1', AlarmCode: '0A1B' }]))
    expect(await screen.findByText(/volverá a subir el adjunto/)).toBeInTheDocument()
  })

  it('procesar reporte en lote (rocessingReport) con Result', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiIdno: 'AAA111' }), alarm({ guid: 'b', vehiIdno: 'BBB222' })])
    const writes = captureWrites('/api/cms/StandardReportAlarmAction_rocessingReport')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findByText('AAA111')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Procesar reporte (2)' }))
    const dlg = screen.getByRole('dialog', { name: 'Procesar reporte de 2 alarmas' })
    await user.selectOptions(within(dlg).getByLabelText('Estado del reporte'), '4')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar reporte' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    const l = writes[0]?.LIST as Array<Record<string, unknown>>
    expect(l.map((x) => x.Result)).toEqual(['4', '4'])
    expect(l[0]).toMatchObject({ Guid: 'a', AccountID: '7' })
  })
})

describe('apelación', () => {
  const upload = (name = 'prueba') => http.post('/api/cms/WebuploaderAction_ajaxAttachAllFileUploadEx', () => HttpResponse.json({ result: 0, filePath: `/files/${name}.png`, fileName: name }))

  async function openAppeal(user: UserEvent) {
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Apelar' }))
    return screen.getByRole('dialog', { name: 'Apelar alarma' })
  }

  it('valida descripción, adjunto obligatorio y tipo de archivo', async () => {
    mockList(LIST, [alarm()])
    const merges = captureWrites(`${APPEAL}/merge`)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openAppeal(user)
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Explica por qué apelas')
    await user.type(within(dlg).getByLabelText('Descripción de la apelación'), 'No estaba distraído')
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('El adjunto no puede estar vacío')
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), new File(['x'], 'macro.xlsm'))
    expect(within(dlg).getAllByRole('alert')[0]).toHaveTextContent('tipo no permitido')
    expect(merges).toHaveLength(0)
  })

  it('máximo 3 adjuntos', async () => {
    mockList(LIST, [alarm()])
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openAppeal(user)
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), [png('1.png'), png('2.png'), png('3.png'), png('4.png')])
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Máximo 3 archivos')
    expect(within(dlg).getAllByRole('listitem')).toHaveLength(3)
  })

  it('éxito: sube los adjuntos y guarda con el cuerpo real de /merge', async () => {
    mockList(LIST, [alarm({ vehiId: 11, recId: 5, armDesc: 'SBAC=1', statusStart: 'a|b', oldStartPosition: 'p1', oldEndPosition: 'p2', armTimeStart: Date.parse('2026-12-04T10:00:00'), createTime: Date.now() - 3_600_000 })])
    server.use(http.get(`${APPEAL}/getAlarmAppealByGuid`, () => HttpResponse.json({ result: 0, data: [] })), upload('uno'))
    const merges = captureWrites(`${APPEAL}/merge`)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openAppeal(user)
    await user.type(within(dlg).getByLabelText('Descripción de la apelación'), 'No estaba distraído')
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), png('captura.png'))
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    await waitFor(() => expect(merges).toHaveLength(1))
    expect(merges[0]).toMatchObject({
      guid: 'g1',
      appealDescribe1: 'No estaba distraído',
      file_path11: '/files/uno.png',
      file_name11: 'captura.png',
      appeal_num: 1,
      approval_status: 2,
      vehiId: 11,
      devIdno: 'D1',
      armType: 618,
      recId: 5,
      armDesc: 'SBAC=1',
      armTimeStartI: 0,
      startPosition: 'p1',
      endPosition: 'p2',
    })
    expect(String(merges[0]?.beginTime)).toMatch(/^\d{4}-\d{2}-\d{2} 00:00:00$/)
    expect(String(merges[0]?.armTimeStart)).toBe('2026-12-04 10:00:00')
    expect(await screen.findByText(/Apelación enviada: Fatiga \(nivel 1\) de ABC123/)).toBeInTheDocument()
  })

  it('si ya existe una apelación no sube nada', async () => {
    mockList(LIST, [alarm()])
    server.use(http.get(`${APPEAL}/getAlarmAppealByGuid`, () => HttpResponse.json({ result: 0, data: [{ id: 1 }] })))
    let uploads = 0
    server.use(http.post('/api/cms/WebuploaderAction_ajaxAttachAllFileUploadEx', () => (uploads++, HttpResponse.json({ result: 0 }))))
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openAppeal(user)
    await user.type(within(dlg).getByLabelText('Descripción de la apelación'), 'x')
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), png())
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(await within(dlg).findByText('Ya existe una apelación para esta alarma.')).toBeInTheDocument()
    expect(uploads).toBe(0)
  })

  it('error al subir el adjunto queda visible y no guarda', async () => {
    mockList(LIST, [alarm()])
    server.use(http.get(`${APPEAL}/getAlarmAppealByGuid`, () => HttpResponse.json({ result: 0, data: [] })), http.post('/api/cms/WebuploaderAction_ajaxAttachAllFileUploadEx', () => HttpResponse.json({ result: 104, msg: 'Demasiados envíos' })))
    const merges = captureWrites(`${APPEAL}/merge`)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openAppeal(user)
    await user.type(within(dlg).getByLabelText('Descripción de la apelación'), 'x')
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), png())
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(await within(dlg).findByText(/Demasiados envíos/)).toBeInTheDocument()
    expect(merges).toHaveLength(0)
  })

  it('no permite apelar pasadas 48 horas y explica por qué', async () => {
    mockList(LIST, [alarm({ createTime: Date.now() - 72 * 3_600_000 })])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    expect(within(aside).getByRole('button', { name: 'Apelar' })).toBeDisabled()
    expect(within(aside).getByText(/Apelar: no disponible, pasaron más de 48 horas/)).toBeInTheDocument()
  })

  const appealRow = (o: Record<string, unknown>) => alarm({ id: 77, ...o })
  const byId = (data: Record<string, unknown>) => server.use(http.get(`${APPEAL}/getAlarmAppealById`, () => HttpResponse.json({ result: 0, data: { id: 77, ...data } })))

  it('primera revisión: aprobar sin comentario', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 2 })])
    byId({ approvalStatus: 2, approvalNum: 0, appealDescribe1: 'Estaba atento', appealUserId1Name: 'Ana' })
    const writes = captureWrites(`${APPEAL}/audit`)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    const aside = await openDetail(user)
    expect(await within(aside).findByText('Estaba atento')).toBeInTheDocument()
    await user.click(within(aside).getByRole('button', { name: 'Revisar apelación' }))
    const dlg = screen.getByRole('dialog', { name: 'Primera revisión de la apelación' })
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige una decisión')
    await user.selectOptions(within(dlg).getByLabelText('Decisión'), 'pass')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    await waitFor(() => expect(writes).toEqual([{ id: 77, approvalDescribe1: '', approvalNum: 1, approvalStatus: 4, approvalStatus1: 2 }]))
    expect(await screen.findByText('Apelación aprobada.')).toBeInTheDocument()
  })

  it('primera revisión: no aprobar exige descripción y devuelve al apelante (estado 1)', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 2 })])
    byId({ approvalStatus: 2, approvalNum: 0 })
    const writes = captureWrites(`${APPEAL}/audit`)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Revisar apelación' }))
    const dlg = screen.getByRole('dialog', { name: 'Primera revisión de la apelación' })
    await user.selectOptions(within(dlg).getByLabelText('Decisión'), 'fail')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('La descripción de la revisión no puede estar vacía')
    await user.type(within(dlg).getByLabelText('Descripción de la revisión'), 'No hay evidencia')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    await waitFor(() => expect(writes).toEqual([{ id: 77, approvalDescribe1: 'No hay evidencia', approvalNum: 1, approvalStatus: 1, approvalStatus1: 1 }]))
  })

  it('segunda revisión: no aprobar es rechazo final (estado 3)', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 2 })])
    byId({ approvalStatus: 2, approvalNum: 1, appealNum: 2, appealDescribe2: 'Aporto video', approvalDescribe1: 'Falta evidencia' })
    const writes = captureWrites(`${APPEAL}/audit`)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Revisar apelación' }))
    const dlg = await screen.findByRole('dialog', { name: 'Segunda revisión de la apelación' })
    expect(await within(dlg).findByText('Aporto video')).toBeInTheDocument()
    await user.selectOptions(within(dlg).getByLabelText('Decisión'), 'fail')
    await user.type(within(dlg).getByLabelText('Descripción de la revisión'), 'Sigue sin pruebas')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    await waitFor(() => expect(writes).toEqual([{ id: 77, approvalDescribe2: 'Sigue sin pruebas', approvalNum: 2, approvalStatus: 3, approvalStatus2: 1 }]))
  })

  it('si otra persona ya revisó, avisa y no guarda', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 2 })])
    let calls = 0
    server.use(http.get(`${APPEAL}/getAlarmAppealById`, () => HttpResponse.json({ result: 0, data: { id: 77, approvalStatus: ++calls === 1 ? 2 : 4, approvalNum: 1 } })))
    const writes = captureWrites(`${APPEAL}/audit`)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Revisar apelación' }))
    const dlg = await screen.findByRole('dialog', { name: /revisión de la apelación/ })
    await waitFor(() => expect(within(dlg).getByLabelText('Decisión')).toBeInTheDocument())
    await user.selectOptions(within(dlg).getByLabelText('Decisión'), 'pass')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    expect(await within(dlg).findByText(/ya fue revisada/)).toBeInTheDocument()
    expect(writes).toHaveLength(0)
  })

  it('auditar solo está disponible en estados 2 y 5', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 4 })])
    byId({ approvalStatus: 4 })
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    const aside = await openDetail(user)
    expect(within(aside).getByRole('button', { name: 'Revisar apelación' })).toBeDisabled()
  })

  it('apelante: segunda apelación cuando la primera revisión no se aprobó', async () => {
    mockList(`${APPEAL}/loadAppealPage`, [appealRow({ approvalStatus: 1 })])
    byId({ approvalStatus: 1, approvalNum: 1, approvalDescribe1: 'Falta evidencia' })
    server.use(upload('dos'))
    const writes = captureWrites(`${APPEAL}/saveSecondAppeal`)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('safeAlarmAppeal')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Corregir apelación' }))
    const dlg = screen.getByRole('dialog', { name: 'Segunda apelación' })
    await user.click(within(dlg).getByRole('button', { name: 'Enviar segunda apelación' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Explica por qué apelas')
    await user.type(within(dlg).getByLabelText('Descripción de la segunda apelación'), 'Adjunto video')
    await user.upload(within(dlg).getByLabelText(/Adjuntos/), png('video.png'))
    await user.click(within(dlg).getByRole('button', { name: 'Enviar segunda apelación' }))
    await waitFor(() => expect(writes).toEqual([{ id: 77, file_path21: '/files/dos.png', file_name21: 'video.png', appealDescribe2: 'Adjunto video' }]))
  })
})

describe('tickets', () => {
  const GENERATE = `${TICKET}generateTicket`

  it('generar: tipo de sanción y contenido por alarma, cuerpo con ticketRelation', async () => {
    const list = mockList(LIST, [alarm({ vehiId: 4, bTimeStr: '2026-12-04 10:00:00', eTimeStr: '2026-12-04 10:00:05', armTypeStr: '疲劳', startJingDu: -73733832, startWeiDu: 4600000, endJingDu: -73733000, endWeiDu: 4600100 })])
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Generar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.selectOptions(within(dlg).getByLabelText('Tipo de sanción'), '3')
    await user.type(within(dlg).getByLabelText('Contenido de la sanción'), 'Multa de 50')
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 1 alarma/ }))
    await waitFor(() => expect(gen).toHaveLength(1))
    expect(gen[0]).toEqual({
      ticketRelation: [
        { guid: 'g1', armTypeStr: '疲劳', armType: '618', armTimeStart: '2026-12-04 10:00:00', handleType: '3', hangleContent: 'Multa de 50', armTimeEnd: '2026-12-04 10:00:05', id: '', speed: '405', tickteId: '', vehiId: '4', startAddress: '-73733832,4600000', endAddress: '-73733000,4600100' },
      ],
    })
    expect(await screen.findByText('Ticket generado con 1 alarma de ABC123.')).toBeInTheDocument()
    await waitFor(() => expect(list.length).toBe(2))
  })

  it('el contenido de la sanción admite 50 caracteres', async () => {
    mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Generar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.type(within(dlg).getByLabelText('Contenido de la sanción'), 'x'.repeat(60))
    expect(within(dlg).getByLabelText('Contenido de la sanción')).toHaveValue('x'.repeat(50))
  })

  it('error del CMS al generar queda visible', async () => {
    mockList(LIST, [alarm()])
    captureWrites(GENERATE, () => HttpResponse.json({ result: 3, message: 'Placa sin empresa' }))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Generar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 1 alarma/ }))
    expect(await within(dlg).findByText(/Placa sin empresa/)).toBeInTheDocument()
  })

  it('lote con vehículos distintos se bloquea sin llamar al CMS', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiIdno: 'AAA111', vehiId: 1 }), alarm({ guid: 'b', vehiIdno: 'BBB222', vehiId: 2 })])
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findByText('AAA111')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Generar ticket (2)' }))
    expect(await screen.findByText(/una sola placa/)).toBeInTheDocument()
    expect(gen).toHaveLength(0)
  })

  it('lote con alarmas del mismo vehículo genera un ticket con todas', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiId: 1 }), alarm({ guid: 'b', vehiId: 1 })])
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findAllByText('ABC123')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Generar ticket (2)' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 2 alarmas/ }))
    await waitFor(() => expect(gen).toHaveLength(1))
    expect((gen[0]?.ticketRelation as unknown[]).length).toBe(2)
  })

  it('falsos positivos y alarmas con ticket no ofrecen ticket', async () => {
    mockList(LIST, [alarm({ handleStatus: 5 }), alarm({ guid: 'g2', vehiIdno: 'TTT111', isGenerateTicket: 1 })])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const a1 = await openDetail(user, 0)
    expect(within(a1).getByRole('button', { name: 'Generar ticket' })).toBeDisabled()
    const a2 = await openDetail(user, 1)
    expect(within(a2).getByText(/Generar ticket: no disponible, ya tiene ticket/)).toBeInTheDocument()
  })

  const ticketRow = { id: 9, vehiIdno: 'ABC123', alarmCount: 2, handle: 0, companyName: 'Acme' }
  const relation = () => server.use(http.post(`${TICKET}loadTickeRelationPage`, () => HttpResponse.json({ result: 0, infos: [alarm({ armType: 721, speed: 600, startAddressStr: 'Calle 1', tickteId: 9, handleType: 3, hangleContent: 'Multa', vehiId: 4, armTimeStart: Date.parse('2026-12-04T10:00:00') })] })))

  it('la lista de tickets filtra por fechas del ticket, código y placa', async () => {
    const calls = mockList(`${TICKET}loadTickePage`, [ticketRow])
    relation()
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('ticketHandle')} />)
    await screen.findByText('ABC123')
    await user.type(screen.getByLabelText('Código del ticket'), '9')
    await user.type(screen.getByLabelText('Placa'), 'ABC123')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(calls.length).toBe(2))
    const last = calls[1] as Record<string, string>
    expect(last.type).toBe('handle')
    expect(last.ticketTimeStart).toMatch(/^\d{4}-\d{2}-\d{2} 00:00:00$/)
    expect(JSON.parse(last.json as string)).toEqual({ id: '9', vehiIdno: 'ABC123' })
    expect(last.begintime).toBeUndefined()
  })

  it('manejar ticket: exige imagen, solo imágenes, sube y guarda certUrl', async () => {
    mockList(`${TICKET}loadTickePage`, [ticketRow])
    relation()
    let n = 0
    server.use(http.post('/api/cms/WebuploaderAction_uploadImgV1Ex', async ({ request }) => {
      expect(new URL(request.url).searchParams.get('path')).toBe('ticket')
      return HttpResponse.json({ result: 0, name: `ticket/img${++n}.png` })
    }))
    const writes = captureWrites(`${TICKET}ticketHandleUpload`)
    const user = userEvent.setup({ applyAccept: false })
    renderUi(<ListScreen cfg={cfg('ticketHandle')} />)
    const aside = await openDetail(user)
    expect(await within(aside).findByText('Frenada brusca')).toBeInTheDocument()
    await user.click(within(aside).getByRole('button', { name: 'Manejar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Manejar ticket 9' })
    await user.click(within(dlg).getByRole('button', { name: 'Guardar comprobantes' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Sube al menos una imagen')
    await user.upload(within(dlg).getByLabelText(/Comprobante/), new File(['x'], 'doc.pdf'))
    expect(within(dlg).getAllByRole('alert')[0]).toHaveTextContent('tipo no permitido')
    await user.upload(within(dlg).getByLabelText(/Comprobante/), [png('a.png'), png('b.png')])
    await user.click(within(dlg).getByRole('button', { name: 'Guardar comprobantes' }))
    await waitFor(() => expect(writes).toEqual([{ id: '9', certUrl: 'ticket/img1.png,ticket/img2.png' }]))
    expect(await screen.findByText(/resuelto con 2 comprobantes/)).toBeInTheDocument()
  })

  it('corregir ticket: carga sus alarmas y reenvía con tickteId', async () => {
    mockList(`${TICKET}loadTickePage`, [ticketRow])
    relation()
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('ticketHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Corregir ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Corregir ticket 9' })
    await waitFor(() => expect(within(dlg).getByLabelText('Tipo de sanción')).toHaveValue('3'))
    expect(within(dlg).getByLabelText('Contenido de la sanción')).toHaveValue('Multa')
    await user.selectOptions(within(dlg).getByLabelText('Tipo de sanción'), '2')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar cambios del ticket' }))
    await waitFor(() => expect(gen).toHaveLength(1))
    expect((gen[0]?.ticketRelation as Array<Record<string, unknown>>)[0]).toMatchObject({ handleType: '2', hangleContent: 'Multa', tickteId: '9', armTimeStart: '2026-12-04 10:00:00' })
  })
})

describe('identificación del conductor', () => {
  it('marca el resultado con el tipo 636 (comando legacy que exige el análisis)', async () => {
    mockList('/api/rest/report/StandardReportAlarmSuBiao_driverDetail.action', [alarm({ armType: 646 })])
    const writes = captureWrites(LEGACY_HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('drivingBehavior-unknow')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Marcar resultado' }))
    const dlg = screen.getByRole('dialog', { name: 'Marcar resultado de identificación' })
    await user.selectOptions(within(dlg).getByLabelText('Resultado'), '1')
    await user.type(within(dlg).getByLabelText('Descripción'), 'Coincide con el registro')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar resultado' }))
    await waitFor(() => expect(writes[0]).toMatchObject({ typeIdno: 636, alarmInfo: 1, condiIdno: 'Coincide con el registro' }))
  })
})
