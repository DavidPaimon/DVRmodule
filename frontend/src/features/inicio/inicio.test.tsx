import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { server } from '../../test/server'
import { meBody } from '../../test/utils'
import { useAuth } from '../auth/store'
import { monitoreoHandlers } from '../monitoreo/__mocks__/handlers'
import { stubLayout } from '../monitoreo/__mocks__/testing'
import { inicioHandlers } from './__mocks__/handlers'
import InicioSection from './InicioSection'
import SafeDashboardPage from './SafeDashboardPage'

const renderUi = (ui: React.ReactElement) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>)
beforeEach(() => {
  document.cookie = 'dvr_csrf=test; Path=/'
  stubLayout(800, 600)
  useAuth.setState({ status: 'authenticated', me: meBody({ privileges: [] }) })
})

describe('Tablero de seguridad', () => {
  it('operación: máximo 6 indicadores visibles, el resto plegado, y cada gráfica con tabla alternativa', async () => {
    server.use(...inicioHandlers().handlers)
    renderUi(<SafeDashboardPage />)
    const kpis = await screen.findByRole('list', { name: 'Indicadores de la flota' })
    expect(within(kpis).getAllByRole('listitem')).toHaveLength(6)
    expect(within(kpis).getByText('912')).toBeInTheDocument()
    expect(screen.getByText('Ver más indicadores (2)')).toBeInTheDocument()
    const chart = await screen.findByRole('region', { name: 'Estado de la flota' })
    expect(within(chart).getAllByText('Normal').length).toBeGreaterThan(0)
    expect(within(chart).getByRole('img', { name: 'Estado de la flota' })).toBeInTheDocument()
    expect(within(chart).getByText('Ver tabla de datos')).toBeInTheDocument()
    expect(within(chart).getByRole('table', { hidden: true })).toBeInTheDocument()
  })

  it('cambia el periodo y vuelve a consultar con searchDays', async () => {
    const m = inicioHandlers()
    server.use(...m.handlers)
    renderUi(<SafeDashboardPage />)
    const user = userEvent.setup()
    await screen.findByRole('list', { name: 'Indicadores de la flota' })
    const before = m.calls.getBoardSummary
    await user.click(screen.getByRole('button', { name: 'Últimos 30 días' }))
    await screen.findByRole('list', { name: 'Indicadores de la flota' })
    expect(m.calls.getBoardSummary).toBe((before ?? 0) + 1)
  })

  it('un bloque con error del CMS muestra mensaje y permite reintentar sin tumbar el resto', async () => {
    const m = inicioHandlers({ fail: ['getV6VehicleAlarmTop'] })
    server.use(...m.handlers)
    renderUi(<SafeDashboardPage />)
    const alerts = await screen.findAllByRole('alert')
    expect(alerts[0]).toHaveTextContent(/Tu sesión venció/)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
    expect(await screen.findByRole('list', { name: 'Indicadores de la flota' })).toBeInTheDocument()
  })

  it('sin datos del servidor muestra ceros y «Sin datos», sin romperse', async () => {
    server.use(...inicioHandlers({ empty: true }).handlers)
    renderUi(<SafeDashboardPage />)
    const kpis = await screen.findByRole('list', { name: 'Indicadores de la flota' })
    expect(within(kpis).getAllByText('0').length).toBeGreaterThan(0)
    expect((await screen.findAllByText('Sin datos para este periodo.')).length).toBeGreaterThan(0)
  })

  it('panel de AI: tasa por 100 km, rankings y procesamiento', async () => {
    server.use(...inicioHandlers().handlers)
    renderUi(<SafeDashboardPage />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Seguridad activa (AI)' }))
    expect(await screen.findByRole('list', { name: 'Indicadores de seguridad activa' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Alarmas por cada 100 km' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Conductores: puntaje' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Procesamiento de alarmas' })).toBeInTheDocument()
  })

  it('panel de datos y supervisión', async () => {
    server.use(...inicioHandlers().handlers)
    renderUi(<SafeDashboardPage />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Datos' }))
    expect(await screen.findByRole('region', { name: 'Usuarios en línea' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Periodo' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Supervisión' }))
    const kpis = await screen.findByRole('list', { name: 'Indicadores de supervisión' })
    expect(within(kpis).getByText('110')).toBeInTheDocument()
    expect(within(kpis).getByText(/Procesadas: 3/)).toBeInTheDocument()
  })

  it('oculta los tableros sin privilegio', async () => {
    useAuth.setState({ me: meBody({ privileges: [161, 165] }) })
    server.use(...inicioHandlers().handlers)
    renderUi(<SafeDashboardPage />)
    expect((await screen.findAllByRole('tab')).map((t) => t.textContent)).toEqual(['Operación diaria', 'Datos'])
  })
})

describe('Portada', () => {
  it('resume la flota con 6 indicadores y enlaza a las secciones', async () => {
    server.use(...monitoreoHandlers({ size: 30 }))
    renderUi(<InicioSection />)
    const kpis = await screen.findByRole('list', { name: 'Resumen de la flota' })
    expect(within(kpis).getAllByRole('listitem')).toHaveLength(6)
    expect(within(kpis).getAllByRole('listitem')[0]).toHaveTextContent('Vehículos30')
    expect(screen.getByRole('link', { name: /Monitoreo/ })).toHaveAttribute('href', '/s/monitoreo')
  })
})
