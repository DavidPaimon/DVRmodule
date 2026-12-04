import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { ToastViewport } from '../../shared/ui/Toast'
import { server } from '../../test/server'
import ReportPage from './ReportPage'
import type { ReportDef } from './types'

const def: ReportDef = {
  name: 'test-report',
  label: 'Kilometraje diario',
  root: 'tongji',
  group: ['Kilometraje'],
  china: false,
  privi: null,
  page: 'StatisticalReports/x.html',
  kind: 'report',
  views: [
    {
      id: '1',
      label: 'Por vehículo',
      endpoint: 'StandardReportLiChengAction_detail',
      extra: { type: 'daily' },
      export: 'StandardReportLiChengAction_detailExcel2',
      columns: [
        { key: 'vehiIdno', label: 'Placa' },
        { key: 'liCheng', label: 'Kilometraje' },
        { key: 'startTime', label: 'Inicio' },
      ],
      select: 'vehicle',
      selectKey: 'vehiIdnos',
      dates: 'date',
      maxDays: 7,
      chart: false,
      pager: true,
    },
  ],
}

const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ vehiIdno: `ABC${from + i}`, liCheng: 52_100, startTime: 1_796_331_588_000 }))
const pageBody = (infos: unknown[], total: number, current = 1) => ({
  result: 0,
  pagination: { currentPage: current, totalPages: Math.ceil(total / 10), pageRecords: 10, totalRecords: total },
  infos,
})

const calls: Array<{ action: string; query: URLSearchParams; form: URLSearchParams }> = []

function mockCms(handler: (c: (typeof calls)[number]) => Response | Promise<Response>) {
  server.use(
    http.get('/api/cms/StandardLoginAction_loadCompanyList', () => HttpResponse.json({ result: 0, companys: [{ id: '2', name: 'Copetran', parentId: 0, level: 1 }] })),
    http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () =>
      HttpResponse.json({ result: 0, vehicles: [{ id: 14, nm: 'GQW311', pid: 2, pnm: 'Copetran' }, { id: 17, nm: '11910', pid: 2, pnm: 'Copetran' }] }),
    ),
    http.post('/api/cms/:action', async ({ request, params }) => {
      const c = { action: String(params.action), query: new URL(request.url).searchParams, form: new URLSearchParams(await request.text()) }
      calls.push(c)
      return handler(c)
    }),
  )
}

function renderReport() {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ReportPage def={def} />
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const setDates = async (user: ReturnType<typeof userEvent.setup>, from: string, to: string) => {
  const [a, b] = screen.getAllByDisplayValue(/\d{4}-\d{2}-\d{2}/) as HTMLInputElement[]
  await user.clear(a!)
  await user.type(a!, from)
  await user.clear(b!)
  await user.type(b!, to)
}

beforeEach(() => {
  calls.length = 0
  document.cookie = 'dvr_csrf=tok; Path=/'
})

describe('ReportPage', () => {
  it('consulta con los filtros, muestra filas en el formato de la plataforma y envía el contrato del CMS', async () => {
    mockCms(() => HttpResponse.json(pageBody(rows(10), 23)))
    const user = userEvent.setup()
    renderReport()
    expect(screen.getByText('Elige los filtros y consulta')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('ABC0')).toBeInTheDocument()
    expect(screen.getAllByText('52,1').length).toBeGreaterThan(0)
    expect(screen.getByText('1–10 de 23')).toBeInTheDocument()
    const c = calls.find((x) => x.action === 'StandardReportLiChengAction_detail')!
    expect(c.form.get('page')).toBe('1')
    expect(c.form.get('type')).toBe('daily')
    expect(JSON.parse(decodeURIComponent(c.form.get('json')!))).toEqual({ vehiIdnos: '*' })
    expect(c.form.get('begintime')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('pagina en el servidor', async () => {
    mockCms((c) => HttpResponse.json(c.form.get('page') === '2' ? pageBody(rows(10, 10), 23, 2) : pageBody(rows(10), 23)))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    await screen.findByText('ABC0')
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(await screen.findByText('ABC10')).toBeInTheDocument()
    expect(screen.getByText('11–20 de 23')).toBeInTheDocument()
    expect(calls.filter((x) => x.action === 'StandardReportLiChengAction_detail').map((x) => x.form.get('page'))).toEqual(['1', '2'])
  })

  it('valida el rango: fin anterior al inicio y máximo de días, sin llamar al servidor', async () => {
    mockCms(() => HttpResponse.json(pageBody([], 0)))
    const user = userEvent.setup()
    renderReport()
    await setDates(user, '2026-12-05', '2026-12-01')
    expect(screen.getByText(/no puede ser posterior/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    await setDates(user, '2026-12-01', '2026-12-20')
    expect(screen.getByText(/no puede pasar de 7 días/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(calls.filter((x) => x.action === 'StandardReportLiChengAction_detail')).toHaveLength(0)
    expect(screen.getByText('Elige los filtros y consulta')).toBeInTheDocument()
  })

  it('estado vacío con guía', async () => {
    mockCms(() => HttpResponse.json(pageBody([], 0)))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('Sin resultados')).toBeInTheDocument()
    expect(screen.getByText(/Prueba con otro rango/)).toBeInTheDocument()
  })

  it('error del servidor con reintento que recupera', async () => {
    let fail = true
    mockCms(() => (fail ? HttpResponse.json({ code: 'upstream_unavailable', message: 'CMS no disponible.' }, { status: 502 }) : HttpResponse.json(pageBody(rows(2), 2))))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('CMS no disponible.')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('ABC0')).toBeInTheDocument()
  })

  it('sin permiso (403)', async () => {
    mockCms(() => HttpResponse.json({ code: 'forbidden', message: 'No tienes permiso.' }, { status: 403 }))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('Sin permiso para este reporte')).toBeInTheDocument()
  })

  it('reintenta con el otro formato de fecha cuando el CMS responde 8', async () => {
    mockCms((c) =>
      /\d{2}:\d{2}:\d{2}/.test(c.form.get('begintime') ?? '')
        ? HttpResponse.json(pageBody(rows(1), 1))
        : HttpResponse.json({ code: 'cms_error', message: 'Error del CMS.', cmsResult: 8 }, { status: 422 }),
    )
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('ABC0')).toBeInTheDocument()
  })

  it('exporta: una sola petición aunque se haga doble clic, con exportType y aviso del centro de descargas', async () => {
    mockCms((c) => (c.action.endsWith('Excel2') ? HttpResponse.json({ result: 0 }) : HttpResponse.json(pageBody(rows(1), 1))))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: /Exportar/ }))
    const item = screen.getByRole('menuitem', { name: /Excel/ })
    await user.dblClick(item)
    expect(await screen.findByText(/centro de descargas/)).toBeInTheDocument()
    const ex = calls.filter((x) => x.action === 'StandardReportLiChengAction_detailExcel2')
    expect(ex).toHaveLength(1)
    expect(ex[0]!.query.get('exportType')).toBe('1')
    expect(ex[0]!.form.get('json')).toBeTruthy()
  })

  it('exportación rechazada por el CMS muestra el error', async () => {
    mockCms(() => HttpResponse.json({ result: 3 }))
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: /Exportar/ }))
    await user.click(screen.getByRole('menuitem', { name: /CSV/ }))
    expect(await screen.findByText(/No se pudo exportar/)).toBeInTheDocument()
  })

  it('la exportación con archivo directo se descarga por fetch y blob', async () => {
    mockCms(() => new HttpResponse('a,b\n1,2', { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="rep.csv"' } }))
    // jsdom no implementa estas dos; solo importa que no haya navegación directa.
    const created: Blob[] = []
    URL.createObjectURL = (b: Blob | MediaSource) => (created.push(b as Blob), 'blob:x')
    URL.revokeObjectURL = () => {}
    HTMLAnchorElement.prototype.click = function () {
      expect(this.download).toBe('rep.csv')
    }
    const user = userEvent.setup()
    renderReport()
    await user.click(screen.getByRole('button', { name: /Exportar/ }))
    await user.click(screen.getByRole('menuitem', { name: /CSV/ }))
    await waitFor(() => expect(created).toHaveLength(1))
    expect(await screen.findByText(/Se descargó rep.csv/)).toBeInTheDocument()
  })

  it('recuerda la selección de vehículos y la vista entre visitas', async () => {
    mockCms(() => HttpResponse.json(pageBody(rows(1), 1)))
    const user = userEvent.setup()
    const first = renderReport()
    await user.click(screen.getByRole('button', { name: /Todos los vehículos/ }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByRole('checkbox', { name: /GQW311/ }))
    await user.click(within(dialog).getByRole('button', { name: /Usar 1 seleccionados/ }))
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    await screen.findByText('ABC0')
    const sent = JSON.parse(decodeURIComponent(calls.find((x) => x.action === 'StandardReportLiChengAction_detail')!.form.get('json')!))
    expect(sent).toEqual({ vehiIdnos: '14' })
    first.unmount()
    renderReport()
    expect(screen.getByRole('button', { name: /1 vehículo/ })).toBeInTheDocument()
    expect(Object.keys(localStorage).some((k) => k === 'dvr.report.test-report')).toBe(true)
    expect(localStorage.getItem('dvr.report.test-report')).not.toMatch(/GQW311/)
  })

  it('doble clic en Consultar no duplica la petición', async () => {
    mockCms(() => HttpResponse.json(pageBody(rows(1), 1)))
    const user = userEvent.setup()
    renderReport()
    await user.dblClick(screen.getByRole('button', { name: 'Consultar' }))
    await screen.findByText('ABC0')
    expect(calls.filter((x) => x.action === 'StandardReportLiChengAction_detail')).toHaveLength(1)
  })
})
