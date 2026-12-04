import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { server } from '../../../test/server'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { stubLayout, stubMatchMedia } from '../__mocks__/testing'
import { useMonitorStore } from '../data/store'
import LocationPage from './LocationPage'
import { registerLocationSlot, useLocationContext } from './slots'

const desktop = (q: string) => q.includes('min-width: 768px')
const renderPage = (props = {}) => render(<QueryClientProvider client={queryClient}><LocationPage {...props} /></QueryClientProvider>)

beforeEach(() => {
  stubLayout(800, 600)
  useMonitorStore.setState({ selectedId: null, followId: null })
  useMonitorStore.getState().resetFilters()
})
afterEach(() => vi.restoreAllMocks())

describe('LocationPage (escritorio)', () => {
  beforeEach(() => stubMatchMedia(desktop))

  it('ensambla árbol, mapa, contadores y pestañas Estados | Alarmas', async () => {
    server.use(...monitoreoHandlers({ size: 30 }))
    renderPage()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(await screen.findByRole('treeitem', { name: /COPETRAN PASAJES/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mapa de la flota' })).toBeInTheDocument()
    const tabs = screen.getByRole('tablist', { name: 'Paneles de monitoreo' })
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Estados', 'Alarmas'])
    expect(await screen.findByRole('table', { name: 'Estado de los vehículos' })).toBeInTheDocument()
    expect(screen.getByLabelText('Resumen de la flota')).toHaveTextContent('Total30')
  })

  it('la pestaña Alarmas es un placeholder y puede reemplazarse sin editar la pantalla', async () => {
    server.use(...monitoreoHandlers({ size: 10 }))
    renderPage()
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Alarmas' }))
    expect(screen.getByText('Alarmas en tiempo real')).toBeInTheDocument()
    let unregister = () => {}
    act(() => {
      unregister = registerLocationSlot('bottomTabs', { id: 'alarmas', label: 'Alarmas', render: (ctx) => <p>Alarmas reales de {ctx.allVehicles.length} vehículos</p> })
    })
    expect(await screen.findByText('Alarmas reales de 10 vehículos')).toBeInTheDocument()
    act(() => unregister())
    expect(await screen.findByText('Alarmas en tiempo real')).toBeInTheDocument()
  })

  it('slots: pestaña extra de detalle y overlay del mapa reciben el contexto', async () => {
    server.use(...monitoreoHandlers({ size: 10 }))
    function Who() {
      const { selected } = useLocationContext()
      return <p>sel:{selected?.plate ?? 'ninguno'}</p>
    }
    renderPage({
      slots: {
        mapOverlays: [{ id: 'x', render: () => <Who /> }],
        detailTabs: [{ id: 'video', label: 'Video', render: (v: { plate: string }) => <p>Video de {v.plate}</p> }],
      },
    })
    expect(await screen.findByText('sel:ninguno')).toBeInTheDocument()
    const item = (await screen.findAllByRole('treeitem'))[0]!
    const user = userEvent.setup()
    await user.click(item)
    const group = (await screen.findAllByRole('treeitem', { expanded: false }))[0]
    if (group) await user.click(group)
    const veh = (await screen.findAllByRole('treeitem', { name: /, (En movimiento|Parqueado|Fuera de línea|Con alarma|Detenido con ACC|Sin GPS válido)$/ }))[0]!
    await user.click(veh)
    const detail = await screen.findByRole('complementary', { name: 'Detalle del vehículo' })
    await user.click(within(detail).getByRole('tab', { name: 'Video' }))
    expect(within(detail).getByText(/^Video de /)).toBeInTheDocument()
    expect(screen.getByText(/^sel:(?!ninguno)/)).toBeInTheDocument()
    await user.click(within(detail).getByRole('button', { name: 'Cerrar detalle' }))
    expect(screen.queryByRole('complementary', { name: 'Detalle del vehículo' })).not.toBeInTheDocument()
  })

  it('si fallan los estados avisa sin perder la lista', async () => {
    server.use(
      http.get('/api/cms/StandardPositionAction_statusEx', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'CMS sin respuesta' }, { status: 502 })),
      ...monitoreoHandlers({ size: 10 }),
    )
    renderPage()
    expect(await screen.findByRole('alert', undefined, { timeout: 10_000 })).toHaveTextContent('CMS sin respuesta')
    expect(await screen.findByRole('treeitem', { name: /COPETRAN PASAJES/ })).toBeInTheDocument()
  })
})

describe('LocationPage (móvil)', () => {
  beforeEach(() => stubMatchMedia(() => false))

  it('árbol en cajón, panel inferior plegado y mapa a pantalla completa', async () => {
    server.use(...monitoreoHandlers({ size: 10 }))
    renderPage()
    expect(screen.queryByRole('tree')).not.toBeInTheDocument()
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Vehículos' }))
    const drawer = await screen.findByRole('dialog', { name: 'Vehículos' })
    expect(await within(drawer).findByRole('treeitem', { name: /COPETRAN PASAJES/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('tab', { name: 'Estados' }))
    expect(await screen.findByRole('tabpanel')).toBeInTheDocument()
  })
})
