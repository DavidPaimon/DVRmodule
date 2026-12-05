import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { server } from '../../test/server'
import ReportPage from './ReportPage'
import type { ReportDef, ReportView } from './types'

const view: ReportView = {
  id: '1',
  label: 'Por vehículo',
  endpoint: null,
  rest: 'report/shift_management/shift_record',
  extra: { type: '' },
  export: null,
  columns: [
    { key: 'vehiIdno', label: 'Placa' },
    { key: 'shiftDriverName', label: 'Conductor saliente' },
  ],
  select: 'vehicle',
  selectKey: 'vehiIdnos',
  dates: 'datetime',
  maxDays: 7,
  chart: false,
  pager: true,
}
const mk = (v: ReportView): ReportDef => ({ name: 'Shift_record', label: 'Registro de turnos', root: 'wisdomCar', group: [], china: true, privi: null, page: 'x.html', kind: 'report', views: [v] })

const forms: URLSearchParams[] = []

function renderReport(def: ReportDef) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ReportPage def={def} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  forms.length = 0
  document.cookie = 'dvr_csrf=tok; Path=/'
  server.use(
    http.get('/api/cms/StandardLoginAction_loadCompanyList', () => HttpResponse.json({ result: 0, companys: [] })),
    http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () => HttpResponse.json({ result: 0, vehicles: [] })),
  )
})

describe('ReportPage en modo REST', () => {
  it('consulta por /api/rest con POST de formulario, page/rp y muestra filas (flexigrid rows/total)', async () => {
    server.use(
      http.post('/api/rest/report/shift_management/shift_record', async ({ request }) => {
        forms.push(new URLSearchParams(await request.text()))
        return HttpResponse.json({ page: 1, total: 1, rows: [{ vehiIdno: 'ABC1', shiftDriverName: 'Ana' }] })
      }),
    )
    const user = userEvent.setup()
    renderReport(mk(view))
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('ABC1')).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(forms[0]?.get('page')).toBe('1')
    expect(forms[0]?.get('rp')).toBe('15')
    expect(forms[0]?.get('begintime')).toBeTruthy()
  })

  it('error del servicio REST con reintento', async () => {
    server.use(http.post('/api/rest/report/shift_management/shift_record', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'CMS no disponible.' }, { status: 502 })))
    const user = userEvent.setup()
    renderReport(mk(view))
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('vista bloqueada: explica el motivo y no consulta', async () => {
    renderReport(mk({ ...view, restBlocked: 'Sus columnas no están verificadas en el espejo.' }))
    expect(await screen.findByText('Esta vista todavía no está disponible')).toBeInTheDocument()
    expect(screen.getByText(/columnas no están verificadas/)).toBeInTheDocument()
  })
})
