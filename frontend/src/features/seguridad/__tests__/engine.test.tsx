import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../../test/server'
import { ListScreen } from '../engine/ListScreen'
import { CONFIGS } from '../screens/configs'
import EngineScreen from '../screens/EngineScreen'
import { alarm, desktopViewport, leaf, LIST, mobileViewport, mockList, renderUi } from './harness'

afterEach(() => vi.restoreAllMocks())

const cfg = CONFIGS.safeAlarmHandle as NonNullable<(typeof CONFIGS)['safeAlarmHandle']>

describe('motor de listas', () => {
  it('muestra filas con nombres en español y estado con texto', async () => {
    mockList(LIST, [alarm()])
    renderUi(<ListScreen cfg={cfg} />)
    expect(await screen.findByText('Fatiga (nivel 1)')).toBeInTheDocument()
    expect(screen.getByText('ABC123')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Sin procesar')).toBeInTheDocument()
    expect(screen.getByText('40.5 km/h')).toBeInTheDocument()
    expect(screen.getByText('5 s')).toBeInTheDocument()
  })

  it('pide la primera página con rango de hoy, objectType fijo y placas = *', async () => {
    const calls = mockList(LIST, [alarm()])
    renderUi(<ListScreen cfg={cfg} />)
    await screen.findByText('ABC123')
    const body = calls[0] as Record<string, string | number>
    expect(body.currentPage).toBe(1)
    expect(body.pageRecords).toBe(15)
    expect(body.objectType).toBe(7)
    expect(body.vehiIdnos).toBe('*')
    expect(String(body.begintime)).toMatch(/^\d{4}-\d{2}-\d{2} 00:00:00$/)
    expect(String(body.endtime)).toMatch(/^\d{4}-\d{2}-\d{2} 23:59:59$/)
  })

  it('pagina en el servidor', async () => {
    const calls: number[] = []
    server.use(
      http.post(LIST, async ({ request }) => {
        const b = (await request.json()) as { currentPage: number }
        calls.push(b.currentPage)
        return HttpResponse.json({ result: 0, infos: [alarm({ guid: `g${b.currentPage}`, vehiIdno: `P${b.currentPage}` })], pagination: { currentPage: b.currentPage, totalPages: 3, totalRecords: 40 } })
      }),
    )
    renderUi(<ListScreen cfg={cfg} />)
    await screen.findByText('P1')
    expect(screen.getByText('1–1 de 40')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))
    await screen.findByText('P2')
    expect(calls).toEqual([1, 2])
  })

  it('aplica filtros y los recuerda; restablecer vuelve al valor por defecto', async () => {
    const calls = mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg} />)
    await screen.findByText('ABC123')
    await user.type(screen.getByLabelText('Placas'), 'XYZ789')
    await user.selectOptions(screen.getByLabelText('Tipo de alarma'), 'dsm')
    await user.selectOptions(screen.getByLabelText('Estado de manejo'), '0')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(calls.length).toBe(2))
    const last = calls[1] as Record<string, string>
    expect(last.vehiIdnos).toBe('XYZ789')
    expect(last.handleStatus).toBe('0')
    expect(last.type?.split(',')).toContain('618')
    expect(JSON.parse(localStorage.getItem('dvr:seg:filtros:safeAlarmHandle') ?? '{}')).toMatchObject({ vehiIdnos: 'XYZ789', group: 'dsm' })
    await user.click(screen.getByRole('button', { name: 'Restablecer filtros' }))
    expect(screen.getByLabelText('Placas')).toHaveValue('')
    expect(screen.getByLabelText('Tipo de alarma')).toHaveValue('')
    expect(JSON.parse(localStorage.getItem('dvr:seg:filtros:safeAlarmHandle') ?? '{}')).toMatchObject({ vehiIdnos: '', group: '' })
  })

  it('valida que la fecha de inicio sea anterior a la de fin y no consulta', async () => {
    const calls = mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg} />)
    await screen.findByText('ABC123')
    const from = screen.getByLabelText('Desde')
    await user.clear(from)
    await user.type(from, '2999-01-01T00:00')
    expect(screen.getByText('La fecha de inicio debe ser anterior a la de fin.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Buscar' })).toBeDisabled()
    expect(calls).toHaveLength(1)
  })

  it('estado vacío indica qué hacer', async () => {
    mockList(LIST, [])
    renderUi(<ListScreen cfg={cfg} />)
    expect(await screen.findByText('Sin resultados')).toBeInTheDocument()
    expect(screen.getByText(/otro rango de fechas/)).toBeInTheDocument()
  })

  it('error del CMS muestra mensaje y reintenta', async () => {
    let n = 0
    server.use(
      http.post(LIST, () => (++n === 1 ? HttpResponse.json({ code: 'cms_error', message: 'Servidor ocupado' }, { status: 400 }) : HttpResponse.json({ result: 0, infos: [alarm()], pagination: { currentPage: 1, totalPages: 1, totalRecords: 1 } }))),
    )
    renderUi(<ListScreen cfg={cfg} />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Servidor ocupado')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('ABC123')).toBeInTheDocument()
  })

  it('result distinto de 0 en HTTP 200 es error; 10001 es sin permiso', async () => {
    mockList(LIST, [], { result: 10001 })
    renderUi(<ListScreen cfg={cfg} />)
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
  })

  it('403 del servidor muestra sin permiso', async () => {
    server.use(http.post(LIST, () => HttpResponse.json({ code: 'forbidden', message: 'x' }, { status: 403 })))
    renderUi(<ListScreen cfg={cfg} />)
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
  })

  it('detalle en panel lateral en PC con acciones según el estado', async () => {
    desktopViewport()
    mockList(LIST, [alarm(), alarm({ guid: 'g2', vehiIdno: 'DEF456', handleStatus: 8, handleContent: '8&Revisada' })])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg} />)
    await screen.findByText('ABC123')
    await user.click(screen.getAllByRole('button', { name: 'Ver detalle' })[1] as HTMLElement)
    const aside = screen.getByRole('complementary', { name: 'Detalle' })
    expect(within(aside).getByRole('button', { name: 'Manejar alarma' })).toBeDisabled()
    expect(within(aside).getByText(/Manejar alarma: no disponible, ya fue procesada/)).toBeInTheDocument()
    expect(within(aside).getByRole('button', { name: 'Ver evidencia' })).toBeEnabled()
    expect(within(aside).getByText('Revisada')).toBeInTheDocument()
  })

  it('en móvil se muestran tarjetas y el detalle abre a pantalla completa', async () => {
    mobileViewport()
    mockList(LIST, [alarm()])
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={cfg} />)
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeInTheDocument()
    await screen.findByText('ABC123')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await user.click(screen.getByText('ABC123'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Manejar alarma' })).toBeEnabled()
  })

  it('EngineScreen sin configuración muestra no encontrado', () => {
    renderUi(<EngineScreen leaf={leaf('inexistente')} />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
