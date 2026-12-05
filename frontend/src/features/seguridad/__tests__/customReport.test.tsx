import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../../test/server'
import CustomReportScreen from '../screens/CustomReportScreen'
import { cmsDate, taskRange } from '../screens/customReportModel'
import { leaf, renderUi } from './harness'

const R = '/api/rest/report/netSafeRpt'
const KEYS = '/api/rest/report/StandardReportAlarmSuBiao_getUserKeyAlarm.action'

describe('informes personalizados (netSafeRpt)', () => {
  it('rangos y fechas como el calendario del CMS', () => {
    expect(taskRange(0, '2026-12')).toEqual({ beginTime: '2026-12-01', endTime: '2026-12-31' })
    expect(taskRange(1, '2026')).toEqual({ beginTime: '2026-01', endTime: '2026-54' })
    expect(taskRange(2, '2026')).toEqual({ beginTime: '2026-01', endTime: '2026-12' })
    expect(cmsDate('2026-W49')).toBe('2026-49')
  })

  it('lista los informes del periodo con tipo, rango y acciones', async () => {
    const calls: Array<Record<string, unknown>> = []
    server.use(http.post(`${R}/queryReportTask`, async ({ request }) => (calls.push((await request.json()) as Record<string, unknown>), HttpResponse.json({ result: 0, data: [{ date: '2026-12-03', upDate: '2026-12-04 08:00:00' }] }))))
    renderUi(<CustomReportScreen leaf={leaf('daily_rpt')} />)
    const list = await screen.findByRole('list', { name: 'Informes generados' })
    expect(within(list).getByText('2026-12-03')).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Descargar' })).toBeInTheDocument()
    expect(calls[0]).toMatchObject({ type: 0 })
    expect(String(calls[0]?.beginTime)).toMatch(/^\d{4}-\d{2}-01$/)
  })

  it('semanal y mensual usan su tipo', async () => {
    const types: unknown[] = []
    server.use(http.post(`${R}/queryReportTask`, async ({ request }) => (types.push(((await request.json()) as { type: number }).type), HttpResponse.json({ result: 0, data: [] }))))
    renderUi(<CustomReportScreen leaf={leaf('weekly_rpt')} />)
    expect(await screen.findByText('Sin informes generados')).toBeInTheDocument()
    expect(types).toEqual([1])
  })

  it('error y sin permiso', async () => {
    server.use(http.post(`${R}/queryReportTask`, () => HttpResponse.json({ result: 10001 })))
    renderUi(<CustomReportScreen leaf={leaf('monthly_rpt')} />)
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
  })

  it('generar: valida fecha, tipos y contenido; consulta y crea con los datos', async () => {
    server.use(http.post(`${R}/queryReportTask`, () => HttpResponse.json({ result: 0, data: [] })), http.get(KEYS, () => HttpResponse.json({ result: 0, nomal: [11], safe: [618, 620] })))
    const queries: Array<Record<string, unknown>> = []
    const creates: Array<Record<string, unknown>> = []
    server.use(
      http.post(`${R}/queryDailyRpt`, async ({ request }) => (queries.push((await request.json()) as Record<string, unknown>), HttpResponse.json({ result: 0, data: { totalList: [{ a: 1 }] } }))),
      http.post(`${R}/createDailyRpt`, async ({ request }) => (creates.push((await request.json()) as Record<string, unknown>), HttpResponse.json({ result: 0 }))),
    )
    const user = userEvent.setup()
    renderUi(<CustomReportScreen leaf={leaf('daily_rpt')} />)
    await screen.findByText('Sin informes generados')
    await user.click(screen.getByRole('button', { name: 'Elegir contenido' }))
    expect(screen.getByText('Elige el día del informe.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Día del informe nuevo'), '2026-12-04')
    await user.click(screen.getByRole('button', { name: 'Elegir contenido' }))
    const dlg = await screen.findByRole('dialog', { name: 'Generar informe 2026-12-04' })
    await within(dlg).findByLabelText('Fatiga (nivel 1)')
    await user.click(within(dlg).getByRole('button', { name: 'Generar informe' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige al menos un tipo de alarma')
    await user.click(within(dlg).getByLabelText('Fatiga (nivel 1)'))
    await user.click(within(dlg).getByRole('button', { name: 'Generar informe' }))
    expect(within(dlg).getByRole('alert')).toHaveTextContent('Elige el contenido del informe')
    await user.click(within(dlg).getByLabelText('Resumen de indicadores de seguridad activa'))
    await user.click(within(dlg).getByRole('button', { name: 'Generar informe' }))
    await waitFor(() => expect(creates).toHaveLength(1))
    expect(queries[0]).toMatchObject({ date: '2026-12-04', armTypes: [618], type: 0, view: false, validityChildren: 0, lang: 'es' })
    expect(creates[0]).toMatchObject({ date: '2026-12-04', type: 0, rpt: '10', downData: JSON.stringify({ totalList: [{ a: 1 }] }), lang: 'es' })
    expect(await screen.findByText('Informe 2026-12-04 generado. Ya puedes descargarlo.')).toBeInTheDocument()
  })

  it('error del CMS al generar queda visible', async () => {
    server.use(http.post(`${R}/queryReportTask`, () => HttpResponse.json({ result: 0, data: [{ date: '2026-12-03' }] })), http.get(KEYS, () => HttpResponse.json({ result: 0, nomal: [], safe: [618] })))
    server.use(http.post(`${R}/queryDailyRpt`, () => HttpResponse.json({ result: 0, data: {} })), http.post(`${R}/createDailyRpt`, () => HttpResponse.json({ result: 5, message: 'Sin datos del día' })))
    const user = userEvent.setup()
    renderUi(<CustomReportScreen leaf={leaf('daily_rpt')} />)
    await user.click(await screen.findByRole('button', { name: 'Regenerar' }))
    const dlg = await screen.findByRole('dialog', { name: 'Generar informe 2026-12-03' })
    await user.click(await within(dlg).findByLabelText('Fatiga (nivel 1)'))
    await user.click(within(dlg).getByLabelText('Resumen de indicadores de seguridad activa'))
    await user.click(within(dlg).getByRole('button', { name: 'Generar informe' }))
    expect(await within(dlg).findByText(/Sin datos del día/)).toBeInTheDocument()
  })

  it('ver datos muestra las secciones del informe', async () => {
    server.use(http.post(`${R}/queryReportTask`, () => HttpResponse.json({ result: 0, data: [{ date: '2026-12-03' }] })), http.post(`${R}/queryDailyRpt`, () => HttpResponse.json({ result: 0, data: { todayCompanyList: [{ companyName: 'Acme', count: 4 }] } })))
    const user = userEvent.setup()
    renderUi(<CustomReportScreen leaf={leaf('daily_rpt')} />)
    await user.click(await screen.findByRole('button', { name: 'Ver datos' }))
    expect(await screen.findByText('Acme')).toBeInTheDocument()
  })
})
