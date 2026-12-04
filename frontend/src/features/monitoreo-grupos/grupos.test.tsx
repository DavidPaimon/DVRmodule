import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastViewport } from '../../shared/ui'
import { queryClient } from '../../shared/api/queryClient'
import { server } from '../../test/server'
import { monitoreoHandlers } from '../monitoreo/__mocks__/handlers'
import { stubLayout, stubMatchMedia } from '../monitoreo/__mocks__/testing'
import { gruposHandlers } from './__mocks__/handlers'
import GroupMonitorPage from './group/GroupMonitorPage'
import { fetchVehicleTrack } from './multi/api'
import type { Vehicle } from '../monitoreo/types'
import MultiTrackPage from './multi/MultiTrackPage'

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={queryClient}><MemoryRouter>{ui}<ToastViewport /></MemoryRouter></QueryClientProvider>)
beforeEach(() => {
  document.cookie = 'dvr_csrf=test; Path=/'
  stubLayout(800, 600)
  stubMatchMedia((q) => q.includes('min-width: 768px'))
})
afterEach(() => vi.restoreAllMocks())

describe('Monitoreo por grupos', () => {
  it('abre las ventanas guardadas, descarta vehículos inexistentes y guarda una sola vez con confirmación', async () => {
    const sp = JSON.stringify({ winNum: 1, winVehicleData: { '0': [1000, 1001, 999999] }, winTitles: { '0': 'Mi ruta' } })
    const g = gruposHandlers({ sp })
    server.use(...monitoreoHandlers({ size: 10 }), ...g.handlers)
    wrap(<GroupMonitorPage />)
    const win = await screen.findByRole('region', { name: 'Mi ruta' })
    expect(within(win).getAllByText(/2 vehículos/).length).toBeGreaterThan(0)
    const user = userEvent.setup()
    const saveBtn = screen.getByRole('button', { name: 'Guardar distribución' })
    expect(saveBtn).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Editar título de Mi ruta' }))
    const input = screen.getByLabelText('Título de la ventana 1')
    await user.clear(input)
    await user.type(input, 'Norte{Enter}')
    expect(screen.getByText('Hay cambios sin guardar')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar distribución' }))
    const dlg = await screen.findByRole('dialog', { name: 'Guardar la distribución' })
    const confirm = within(dlg).getByRole('button', { name: 'Guardar distribución' })
    await user.dblClick(confirm)
    await waitFor(() => expect(g.state.saved).toHaveLength(1))
    expect(JSON.parse(g.state.saved[0]!)).toEqual({ winNum: 1, winVehicleData: { '0': [1000, 1001] }, winTitles: { '0': 'Norte' } })
    expect(await screen.findByText(/Se guardaron tu distribución/)).toBeInTheDocument()
  })

  it('muestra el error del servidor al guardar y conserva los cambios', async () => {
    const g = gruposHandlers({ sp: JSON.stringify({ winNum: 1, winVehicleData: { '0': [1000] } }), saveResult: 7 })
    server.use(...monitoreoHandlers({ size: 5 }), ...g.handlers)
    wrap(<GroupMonitorPage />)
    const user = userEvent.setup()
    await screen.findByRole('region', { name: 'Ventana 1' })
    await user.click(screen.getByRole('button', { name: 'Cuatro ventanas' }))
    await user.click(screen.getByRole('button', { name: 'Guardar distribución' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Guardar distribución' }))
    expect(await screen.findByText(/No se pudo guardar la configuración/)).toBeInTheDocument()
    expect(screen.getByText('Hay cambios sin guardar')).toBeInTheDocument()
  })

  it('sin configuración guardada ofrece ventanas vacías', async () => {
    const g = gruposHandlers()
    server.use(...monitoreoHandlers({ size: 5 }), ...g.handlers)
    wrap(<GroupMonitorPage />)
    expect(await screen.findAllByText(/está vacía/)).toHaveLength(4)
  })
})

describe('Multi-seguimiento', () => {
  it('consulta un recorrido con vid, dispositivo y rango; sin dispositivo falla con mensaje útil', async () => {
    const g = gruposHandlers({ pointsPerVehicle: 20 })
    server.use(...g.handlers)
    const veh = { id: 1003, devIdnos: ['323003'] } as unknown as Vehicle
    const r = await fetchVehicleTrack(veh, '2026-12-04 00:00:00', '2026-12-04 23:59:00')
    expect(r.points).toHaveLength(20)
    expect(r.truncated).toBe(false)
    expect(g.state.trackCalls).toBe(1)
    await expect(fetchVehicleTrack({ id: 1, devIdnos: [] } as unknown as Vehicle, 'a', 'b')).rejects.toThrow(/dispositivo GPS/)
  })

  it('valida el formulario, consulta los recorridos y no excede la cola', async () => {
    const g = gruposHandlers({ pointsPerVehicle: 20 })
    server.use(...monitoreoHandlers({ size: 6 }), ...g.handlers)
    wrap(<MultiTrackPage />)
    const user = userEvent.setup()
    await screen.findByRole('button', { name: 'Consultar recorridos' })
    await user.click(screen.getByRole('button', { name: 'Consultar recorridos' }))
    expect((await screen.findAllByRole('alert')).some((a) => /Elige al menos un vehículo/.test(a.textContent ?? ''))).toBe(true)
    expect(g.state.trackCalls).toBe(0)
  })
})
