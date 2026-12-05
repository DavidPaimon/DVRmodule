import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { server } from '../../test/server'
import { monitoreoHandlers } from '../monitoreo/__mocks__/handlers'
import { stubLayout } from '../monitoreo/__mocks__/testing'
import { reproduccionHandlers } from './__mocks__/handlers'
import EvidenceView from './evidence/EvidenceView'
import TrackView from './track/TrackView'
import VideoView from './video/VideoView'

beforeEach(() => {
  stubLayout()
  document.cookie = 'dvr_csrf=t; Path=/'
  server.use(...monitoreoHandlers({ size: 20 }))
})
afterEach(() => vi.restoreAllMocks())

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>)
const seedVehicle = (key: string) => localStorage.setItem(`dvr.reproduccion.${key}`, JSON.stringify({ vehicleIds: [1000] }))

describe('TrackView', () => {
  it('pide vehículo antes de buscar', async () => {
    server.use(...reproduccionHandlers())
    wrap(<TrackView />)
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Buscar recorrido' }))
    expect(await screen.findByText('Elige un vehículo.')).toBeInTheDocument()
  })

  it('carga 3 páginas, muestra resumen, paradas y permite detener/reproducir', async () => {
    const pages: string[] = []
    server.use(
      http.post('/api/rest/report/StandardTrackAction_query.action', ({ request }) => {
        pages.push(new URL(request.url).searchParams.get('currentPage')!)
        return undefined
      }),
      ...reproduccionHandlers({ trackPoints: 1100 }),
    )
    seedVehicle('track.normal')
    const user = userEvent.setup()
    wrap(<TrackView />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Vehículo/ }).textContent).not.toMatch(/Elegir/))
    await user.click(screen.getByRole('button', { name: 'Buscar recorrido' }))
    expect(await screen.findByText('Distancia')).toBeInTheDocument()
    await waitFor(() => expect(pages).toEqual(['1', '2', '3']))
    await waitFor(() => expect(screen.getByText(/Punto 1 de 1100/)).toBeInTheDocument())
    await user.click(screen.getByRole('tab', { name: 'Paradas' }))
    expect(await screen.findByRole('table', { name: 'Paradas del recorrido' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Analizar kilometraje' }))
    await user.clear(screen.getByLabelText('Punto inicial'))
    await user.type(screen.getByLabelText('Punto inicial'), '9999')
    await user.click(screen.getByRole('button', { name: 'Calcular kilometraje' }))
    expect(await screen.findByText(/Indica un punto inicial menor/)).toBeInTheDocument()
  }, 45_000)

  it('muestra estado vacío y error con reintento', async () => {
    server.use(http.post('/api/rest/report/StandardTrackAction_query.action', () => HttpResponse.json({ result: 0, infos: [], pagination: { currentPage: 1, totalPages: 1 } })))
    seedVehicle('track.normal')
    const user = userEvent.setup()
    wrap(<TrackView />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Vehículo/ }).textContent).not.toMatch(/Elegir/))
    await user.click(screen.getByRole('button', { name: 'Buscar recorrido' }))
    expect(await screen.findByText('Sin datos de recorrido')).toBeInTheDocument()
    server.use(http.post('/api/rest/report/StandardTrackAction_query.action', () => HttpResponse.json({ result: 24 })))
    await user.click(screen.getByRole('button', { name: 'Cambiar consulta' }))
    await user.click(screen.getByRole('button', { name: 'Buscar de nuevo' }))
    expect(await screen.findByText(/No tienes permiso para esta consulta/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})

describe('VideoView', () => {
  it('busca, lista y exige confirmación para borrar (solo admin); no borra al volver', async () => {
    const deleted: URL[] = []
    server.use(...reproduccionHandlers({ onDelete: (u) => deleted.push(u) }))
    const { useAuth } = await import('../auth/store')
    useAuth.setState({ status: 'authenticated', me: { account: 'a', privileges: [], menu: [], flags: { isAdmin: true, enableMediaDel: true }, serverVersion: 't' } })
    seedVehicle('video')
    const user = userEvent.setup()
    wrap(<VideoView />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Vehículo/ }).textContent).not.toMatch(/Elegir/))
    await user.click(screen.getByRole('button', { name: /Buscar grabaciones/ }))
    const table = await screen.findByRole('table', { name: 'Grabaciones encontradas' })
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(2)
    const del = within(table).getAllByRole('button', { name: /^Borrar/ })[0]!
    await user.click(del)
    const dlg = await screen.findByRole('dialog', { name: 'Borrar grabación' })
    expect(dlg).toHaveTextContent('No se puede recuperar')
    await user.click(within(dlg).getByRole('button', { name: 'No borrar' }))
    expect(deleted).toHaveLength(0)
    await user.click(within(table).getAllByRole('button', { name: /^Borrar/ })[0]!)
    const btn = within(await screen.findByRole('dialog', { name: 'Borrar grabación' })).getByRole('button', { name: 'Borrar grabación' })
    await user.dblClick(btn)
    await waitFor(() => expect(deleted).toHaveLength(1))
    expect(deleted[0]!.searchParams.get('FILEPATH')).toBeTruthy()
    useAuth.setState({ status: 'idle', me: null })
  })

  it('muestra error útil si el equipo está fuera de línea', async () => {
    server.use(http.get('/api/media/files', () => HttpResponse.json({ code: 'device_unavailable', message: 'x' }, { status: 422 })))
    seedVehicle('video')
    const user = userEvent.setup()
    wrap(<VideoView />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Vehículo/ }).textContent).not.toMatch(/Elegir/))
    await user.click(screen.getByRole('button', { name: /Buscar grabaciones/ }))
    expect(await screen.findByText(/fuera de línea/)).toBeInTheDocument()
  })
})

describe('EvidenceView', () => {
  it('lista y abre el detalle con imágenes', async () => {
    server.use(...reproduccionHandlers())
    localStorage.setItem('dvr.reproduccion.evidence.operation.vehicles', JSON.stringify([1000]))
    const user = userEvent.setup()
    wrap(<EvidenceView kind="operation" />)
    await user.click(screen.getByRole('button', { name: 'Buscar evidencias' }))
    await user.click(await screen.findByRole('button', { name: /Ver evidencia de ABC123/ }))
    expect(await screen.findByLabelText('Detalle de la evidencia')).toBeInTheDocument()
    await user.click(await screen.findByRole('tab', { name: /Imágenes/ }))
    expect(await screen.findByRole('img', { name: /Imagen 1 de la alarma de ABC123/ })).toHaveAttribute('src', expect.stringContaining('/api/media/alarm-image'))
  })
})
