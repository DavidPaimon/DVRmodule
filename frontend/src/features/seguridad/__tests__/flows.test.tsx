import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../../test/server'
import { ListScreen } from '../engine/ListScreen'
import { CONFIGS } from '../screens/configs'
import { alarm, desktopViewport, HANDLE, LIST, mockList, renderUi } from './harness'

const cfg = (k: string) => CONFIGS[k] as NonNullable<(typeof CONFIGS)[string]>

beforeEach(() => desktopViewport())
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

describe('manejar alarma', () => {
  async function openHandle(user: UserEvent) {
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Manejar alarma' }))
    return screen.getByRole('dialog', { name: 'Manejar alarma' })
  }

  it('valida antes de enviar', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige cómo se maneja la alarma.')
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Escribe el contenido del manejo.')
    await user.type(within(dlg).getByLabelText('Contenido del manejo'), 'x'.repeat(241))
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('hasta 240 caracteres')
    expect(writes).toHaveLength(0)
  })

  it('éxito: envía el payload del CMS, avisa qué cambió y refresca la lista', async () => {
    const list = mockList(LIST, [alarm()])
    const writes = captureWrites(HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido del manejo'), 'Se llamó al conductor')
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toEqual([{ vehiIdnos: 'g1', condiIdno: '8&Se llamó al conductor', typeIdno: '618', sourceIdno: 'D1', vehiColor: '1', devIdnos: 'D1', handleStatus: 8 }])
    expect(await screen.findByText('Alarma manejada: Fatiga (nivel 1) de ABC123.')).toBeInTheDocument()
    await waitFor(() => expect(list.length).toBe(2))
  })

  it('falso positivo exige motivo y lo envía como contenido', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(HANDLE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '5')
    expect(within(dlg).queryByLabelText('Contenido del manejo')).not.toBeInTheDocument()
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige el motivo')
    await user.selectOptions(within(dlg).getByLabelText('Motivo del falso positivo'), 'badweather')
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({ condiIdno: '5&badweather', handleStatus: 5 })
  })

  it('error del CMS: muestra el motivo, mantiene el diálogo y no refresca', async () => {
    const list = mockList(LIST, [alarm()])
    captureWrites(HANDLE, () => HttpResponse.json({ result: 7, message: 'Alarma bloqueada' }))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido del manejo'), 'ok')
    await user.click(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    expect(await within(dlg).findByText(/El servidor rechazó la operación\. Alarma bloqueada/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Manejar alarma' })).toBeInTheDocument()
    expect(list).toHaveLength(1)
  })

  it('doble clic = una sola petición', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites(HANDLE, async () => {
      await new Promise((r) => setTimeout(r, 100))
      return HttpResponse.json({ result: 0 })
    })
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const dlg = await openHandle(user)
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '8')
    await user.type(within(dlg).getByLabelText('Contenido del manejo'), 'ok')
    await user.dblClick(within(dlg).getByRole('button', { name: 'Manejar alarma' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toHaveLength(1)
  })

  it('lote: maneja las seleccionadas y reintenta solo las que fallaron', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiIdno: 'AAA111' }), alarm({ guid: 'b', vehiIdno: 'BBB222' }), alarm({ guid: 'c', vehiIdno: 'CCC333', handleStatus: 8 })])
    let failB = true
    const writes = captureWrites(HANDLE, () => HttpResponse.json({ result: 0 }))
    server.use(
      http.post(HANDLE, async ({ request }) => {
        const b = (await request.json()) as { vehiIdnos: string }
        writes.push(b)
        return b.vehiIdnos === 'b' && failB ? HttpResponse.json({ result: 9, message: 'sin enlace' }) : HttpResponse.json({ result: 0 })
      }),
    )
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findByText('AAA111')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Manejar seleccionadas (3)' }))
    const dlg = screen.getByRole('dialog', { name: 'Manejar 2 alarmas' })
    await user.selectOptions(within(dlg).getByLabelText('Cómo se maneja'), '4')
    await user.type(within(dlg).getByLabelText('Contenido del manejo'), 'Aviso')
    await user.click(within(dlg).getByRole('button', { name: 'Manejar 2 alarmas' }))
    expect(await within(dlg).findByRole('list', { name: 'Alarmas que fallaron' })).toHaveTextContent('BBB222')
    expect(writes.map((w) => w.vehiIdnos)).toEqual(['a', 'b'])
    failB = false
    await user.click(within(dlg).getByRole('button', { name: 'Reintentar 1 fallidas' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes.map((w) => w.vehiIdnos)).toEqual(['a', 'b', 'b'])
  })
})

describe('apelación y auditoría', () => {
  it('apelar: valida, envía y confirma', async () => {
    mockList(LIST, [alarm()])
    const writes = captureWrites('/api/cms/StandardAlarmAppeal_save')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Apelar' }))
    const dlg = screen.getByRole('dialog', { name: 'Apelar alarma' })
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Explica por qué apelas')
    await user.type(within(dlg).getByLabelText('Motivo de la apelación'), 'El conductor estaba atento')
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    await waitFor(() => expect(writes).toEqual([{ guid: 'g1', reason: 'El conductor estaba atento' }]))
    expect(await screen.findByText('Apelación enviada: Fatiga (nivel 1) de ABC123.')).toBeInTheDocument()
  })

  it('no permite apelar pasadas 48 horas y explica por qué', async () => {
    mockList(LIST, [alarm({ createTime: Date.now() - 72 * 3_600_000 })])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    expect(within(aside).getByRole('button', { name: 'Apelar' })).toBeDisabled()
    expect(within(aside).getByText(/Apelar: no disponible, pasaron más de 48 horas/)).toBeInTheDocument()
  })

  it('apelar: error del CMS queda visible', async () => {
    mockList(LIST, [alarm()])
    captureWrites('/api/cms/StandardAlarmAppeal_save', () => HttpResponse.json({ code: 'cms_error', message: 'Ya existe una apelación' }, { status: 400 }))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Apelar' }))
    const dlg = screen.getByRole('dialog', { name: 'Apelar alarma' })
    await user.type(within(dlg).getByLabelText('Motivo de la apelación'), 'motivo')
    await user.click(within(dlg).getByRole('button', { name: 'Enviar apelación' }))
    expect(await within(dlg).findByRole('alert')).toHaveTextContent('Ya existe una apelación')
  })

  it('auditar: solo pendientes; rechazar exige comentario; envía la decisión', async () => {
    mockList('/api/cms/StandardAlarmAppeal_loadAppealPage', [alarm({ id: 77, approvalStatus: 2 }), alarm({ guid: 'g9', id: 78, approvalStatus: 4 })])
    const writes = captureWrites('/api/cms/StandardAlarmAppeal_audit')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppealAudit')} />)
    await screen.findAllByText('Pendiente de revisión')
    const aside2 = await openDetail(user, 1)
    expect(within(aside2).getByRole('button', { name: 'Revisar apelación' })).toBeDisabled()
    const aside = await openDetail(user, 0)
    await user.click(within(aside).getByRole('button', { name: 'Revisar apelación' }))
    const dlg = screen.getByRole('dialog', { name: 'Revisar apelación' })
    await user.selectOptions(within(dlg).getByLabelText('Decisión'), '3')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Explica el motivo')
    await user.type(within(dlg).getByLabelText('Comentario para el apelante'), 'No hay evidencia')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar decisión' }))
    await waitFor(() => expect(writes).toEqual([{ id: '77', result: 3, comment: 'No hay evidencia' }]))
    expect(await screen.findByText(/Decisión guardada: rechazar definitivamente/)).toBeInTheDocument()
  })

  it('apelante: corrige una apelación devuelta', async () => {
    mockList('/api/cms/StandardAlarmAppeal_loadAppealPage', [alarm({ id: 55, approvalStatus: 1 })])
    const writes = captureWrites('/api/cms/StandardAlarmAppeal_save')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmAppeal')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Corregir apelación' }))
    const dlg = screen.getByRole('dialog', { name: 'Corregir apelación' })
    await user.type(within(dlg).getByLabelText('Motivo de la apelación'), 'Más detalle')
    await user.click(within(dlg).getByRole('button', { name: 'Reenviar apelación' }))
    await waitFor(() => expect(writes).toEqual([{ id: '55', reason: 'Más detalle' }]))
  })
})

describe('tickets', () => {
  const EXISTS = '/api/cms/StandardReportTicketHandleAction_judgmentTicketExist'
  const GENERATE = '/api/cms/StandardReportTicketHandleAction_generateTicket'

  it('generar: avisa si ya existe un ticket y no genera', async () => {
    mockList(LIST, [alarm()])
    captureWrites(EXISTS, () => HttpResponse.json({ result: 0, message: 'La alarma g1 ya tiene ticket' }))
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Generar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 1 alarma/ }))
    expect(await within(dlg).findByRole('alert')).toHaveTextContent('ya tiene ticket')
    expect(gen).toHaveLength(0)
  })

  it('generar: éxito con confirmación y refresco', async () => {
    const list = mockList(LIST, [alarm()])
    captureWrites(EXISTS, () => HttpResponse.json({ result: 0 }))
    const gen = captureWrites(GENERATE)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    await user.click(within(aside).getByRole('button', { name: 'Generar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 1 alarma/ }))
    await waitFor(() => expect(gen).toEqual([{ guids: ['g1'], content: '' }]))
    expect(await screen.findByText('Ticket generado con 1 alarma de ABC123.')).toBeInTheDocument()
    await waitFor(() => expect(list.length).toBe(2))
  })

  it('lote con placas distintas se bloquea sin llamar al CMS', async () => {
    mockList(LIST, [alarm({ guid: 'a', vehiIdno: 'AAA111' }), alarm({ guid: 'b', vehiIdno: 'BBB222' })])
    const exists = captureWrites(EXISTS)
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    await screen.findByText('AAA111')
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las de esta página' }))
    await user.click(screen.getByRole('button', { name: 'Generar ticket (2)' }))
    const dlg = screen.getByRole('dialog', { name: 'Generar ticket' })
    await user.click(within(dlg).getByRole('button', { name: /Generar ticket de 2 alarmas/ }))
    expect((await within(dlg).findAllByRole('alert'))[0]).toHaveTextContent('una sola placa')
    expect(exists).toHaveLength(0)
  })

  it('falsos positivos no ofrecen ticket', async () => {
    mockList(LIST, [alarm({ handleStatus: 5 })])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('safeAlarmHandle')} />)
    const aside = await openDetail(user)
    expect(within(aside).getByRole('button', { name: 'Generar ticket' })).toBeDisabled()
  })

  it('manejar ticket: valida y guarda la resolución; el detalle lista sus alarmas', async () => {
    mockList('/api/cms/StandardReportTicketHandleAction_loadTickePage', [{ id: 9, vehiIdno: 'ABC123', alarmCount: 2, handle: 0, companyName: 'Acme' }])
    server.use(http.post('/api/cms/StandardReportTicketHandleAction_loadTickeRelationPage', () => HttpResponse.json({ result: 0, infos: [alarm({ armType: 721, speed: 600, startAddressStr: 'Calle 1' })] })))
    const writes = captureWrites('/api/cms/StandardReportTicketHandleAction_handleTicket')
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg('ticketHandle')} />)
    const aside = await openDetail(user)
    expect(await within(aside).findByText('Frenada brusca')).toBeInTheDocument()
    expect(within(aside).getByText('Calle 1')).toBeInTheDocument()
    await user.click(within(aside).getByRole('button', { name: 'Manejar ticket' }))
    const dlg = screen.getByRole('dialog', { name: 'Manejar ticket 9' })
    await user.click(within(dlg).getByRole('button', { name: 'Guardar resolución' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Escribe cómo se resolvió')
    await user.type(within(dlg).getByLabelText('Resolución'), 'Conductor sancionado')
    await user.click(within(dlg).getByRole('button', { name: 'Guardar resolución' }))
    await waitFor(() => expect(writes).toEqual([{ id: '9', result: 'Conductor sancionado' }]))
  })
})

describe('identificación del conductor', () => {
  it('marca el resultado con el tipo 636', async () => {
    mockList('/api/cms/StandardReportAlarmSuBiao_driverDetail', [alarm({ armType: 646 })])
    const writes = captureWrites(HANDLE)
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
