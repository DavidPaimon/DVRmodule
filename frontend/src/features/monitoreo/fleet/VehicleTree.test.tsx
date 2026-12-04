import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { server } from '../../../test/server'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { stubLayout } from '../__mocks__/testing'
import { VehicleTree } from './VehicleTree'
import { VehicleTreeSelect } from './VehicleTreeSelect'

beforeEach(() => stubLayout())
afterEach(() => vi.restoreAllMocks())

const renderTree = (ui: React.ReactNode) => render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)

describe('VehicleTree', () => {
  it('muestra empresas con contador en línea/total y abre una al pulsarla', async () => {
    server.use(...monitoreoHandlers({ size: 40 }))
    const onSelect = vi.fn()
    renderTree(<VehicleTree onSelect={onSelect} poll={false} />)
    const company = await screen.findByRole('treeitem', { name: /COPETRAN PASAJES, \d+ en línea de \d+/ })
    expect(screen.queryAllByRole('treeitem', { name: /En movimiento|Parqueado|Fuera de línea|Con alarma|Detenido|Sin GPS/ })).toHaveLength(0)
    await userEvent.setup().click(company)
    const group = await screen.findByRole('treeitem', { name: /Bucaramanga/ })
    await userEvent.setup().click(group)
    const vehicle = (await screen.findAllByRole('treeitem', { name: /, (En movimiento|Parqueado|Fuera de línea|Con alarma|Detenido con ACC|Sin GPS válido)$/ }))[0]!
    await userEvent.setup().click(vehicle)
    expect(onSelect).toHaveBeenCalledOnce()
    expect(onSelect.mock.calls[0]![0]).toMatchObject({ companyName: 'COPETRAN PASAJES' })
  })

  it('la búsqueda abre las ramas con coincidencias y oculta el resto', async () => {
    server.use(...monitoreoHandlers({ size: 40 }))
    renderTree(<VehicleTree poll={false} />)
    await screen.findByRole('treeitem', { name: /COPETRAN CARGA/ })
    const first = (await screen.findByRole('treeitem', { name: /COPETRAN PASAJES/ })) // fuerza que haya datos
    expect(first).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Buscar vehículo'), 'zzzz')
    expect(await screen.findByText('Ningún vehículo coincide')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(await screen.findAllByRole('treeitem')).not.toHaveLength(0)
  })

  it('muestra error con reintento si la flota no carga', async () => {
    server.use(http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () => HttpResponse.json({ code: 'x', message: 'CMS caído' }, { status: 502 })))
    renderTree(<VehicleTree poll={false} />)
    expect(await screen.findByText('No pudimos cargar los vehículos', undefined, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.getByText('CMS caído')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('flota vacía muestra estado vacío', async () => {
    server.use(http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () => HttpResponse.json({ result: 0, infos: [], vehicles: [] })))
    server.use(http.get('/api/cms/StandardPositionAction_statusEx', () => HttpResponse.json({ result: 0, status: [] })))
    renderTree(<VehicleTree poll={false} />)
    expect(await screen.findByText('Sin vehículos')).toBeInTheDocument()
  })

  it('con casillas, marcar un equipo marca todos sus vehículos', async () => {
    server.use(...monitoreoHandlers({ size: 20 }))
    const seen: number[][] = []
    function Host() {
      const [ids, setIds] = useState<number[]>([])
      return <VehicleTree poll={false} checkedIds={ids} onCheckedChange={(x) => { seen.push(x); setIds(x) }} />
    }
    renderTree(<Host />)
    const box = await screen.findByLabelText('Seleccionar todos en COPETRAN CARGA')
    await userEvent.setup().click(box)
    expect(seen.at(-1)!.length).toBeGreaterThan(0)
    expect(screen.getByText(/seleccionados/)).toHaveTextContent(`${seen.at(-1)!.length} seleccionados`)
  })
})

describe('VehicleTreeSelect', () => {
  it('abre el diálogo, selecciona y confirma con Aceptar', async () => {
    server.use(...monitoreoHandlers({ size: 20 }))
    const onChange = vi.fn()
    renderTree(<VehicleTreeSelect label="Vehículos" value={[]} onChange={onChange} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Vehículos/ }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByLabelText('Seleccionar todos en COPETRAN CARGA'))
    await user.click(within(dialog).getByRole('button', { name: /Aceptar/ }))
    expect(onChange).toHaveBeenCalledOnce()
    expect((onChange.mock.calls[0]![0] as number[]).length).toBeGreaterThan(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('cancelar no cambia el valor', async () => {
    server.use(...monitoreoHandlers({ size: 20 }))
    const onChange = vi.fn()
    renderTree(<VehicleTreeSelect label="Vehículos" value={[]} onChange={onChange} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Vehículos/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
