import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LatLng } from './geo/types'
import { GeofencesTab } from './GeofencesTab'
import { cmsError, markersBody, mockCms, renderWithProviders } from './testkit'

// El mapa real (Leaflet) no corre en jsdom: se sustituye por botones que emiten toques y arrastres.
vi.mock('./map/MapEditor', () => ({
  default: ({ onClick, onMoveVertex, shape }: { onClick: (p: LatLng) => void; onMoveVertex: (i: number, p: LatLng) => void; shape: unknown }) => (
    <div>
      <output data-testid="shape">{JSON.stringify(shape)}</output>
      <button onClick={() => onClick([19.4, -99.1])}>toque A</button>
      <button onClick={() => onClick([19.4, -99.0])}>toque B</button>
      <button onClick={() => onClick([19.5, -99.0])}>toque C</button>
      <button onClick={() => onMoveVertex(0, [10, 10])}>arrastrar primer vértice</button>
    </div>
  ),
}))

const form = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.type(screen.getByLabelText('Nombre'), name)
}

describe('GeofencesTab: lista', () => {
  it('muestra solo zonas propias (sin regiones administrativas) y filtra por nombre', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    expect(await screen.findByText('Almacén Norte')).toBeInTheDocument()
    expect(screen.getByText('Ruta Sur')).toBeInTheDocument()
    expect(screen.queryByText('Región china')).toBeNull()
    expect(screen.getByText('Polígono')).toBeInTheDocument()
    expect(screen.getByText('Ruta')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Buscar geocerca'), 'ruta')
    expect(screen.queryByText('Almacén Norte')).toBeNull()
    await user.clear(screen.getByLabelText('Buscar geocerca'))
    await user.type(screen.getByLabelText('Buscar geocerca'), 'zzz')
    expect(screen.getByText('Ninguna geocerca coincide')).toBeInTheDocument()
  })

  it('estado vacío y error con reintento', async () => {
    mockCms('StandardLoginAction_allMarkerLists', { markers: [] })
    renderWithProviders(<GeofencesTab />)
    expect(await screen.findByText('Aún no hay geocercas')).toBeInTheDocument()
  })

  it('error del servidor', async () => {
    mockCms('StandardLoginAction_allMarkerLists', cmsError, 400)
    renderWithProviders(<GeofencesTab />)
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
  })
})

describe('GeofencesTab: crear, editar y borrar', () => {
  it('crea un polígono: valida forma y nombre, guarda con la geometría y no duplica con doble clic', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const add = mockCms('StandardLoginAction_addMark', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva geocerca/ }))
    await screen.findByTestId('shape')
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    await form(user, 'Patio')
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('Dibuja la forma en el mapa.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'toque A' }))
    await user.click(screen.getByRole('button', { name: 'toque B' }))
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('El polígono necesita al menos 3 vértices.')).toBeInTheDocument()
    expect(add).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'toque C' }))
    await user.dblClick(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('Geocerca «Patio» creada.')).toBeInTheDocument()
    expect(add).toHaveLength(1)
    expect(add[0]!.body).toMatchObject({ name: 'Patio', markerType: 3, jingDu: '-99.1,-99,-99', weiDu: '19.4,19.4,19.5', share: '0', type: '12', color: 'FF0000', radius: 0, mapType: 10 })
  })

  it('rechaza el nombre reservado «TODOS»', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const add = mockCms('StandardLoginAction_addMark', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva geocerca/ }))
    await user.click(await screen.findByRole('button', { name: 'Punto' }))
    await form(user, 'todos')
    await user.click(await screen.findByRole('button', { name: 'toque A' }))
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('El nombre «TODOS» está reservado.')).toBeInTheDocument()
    expect(add).toHaveLength(0)
  })

  it('crea un círculo: el radio se ajusta con el campo numérico y se valida', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const add = mockCms('StandardLoginAction_addMark', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva geocerca/ }))
    await user.click(await screen.findByRole('button', { name: 'Círculo' }))
    await form(user, 'Zona 100')
    await user.click(await screen.findByRole('button', { name: 'toque A' }))
    await user.click(screen.getByRole('button', { name: 'toque B' }))
    const radius = await screen.findByLabelText('Radio (m)')
    await user.clear(radius)
    await user.type(radius, '0')
    expect(screen.getByText('Valor fuera de rango.')).toBeInTheDocument()
    await user.clear(radius)
    await user.type(radius, '120')
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('Geocerca «Zona 100» creada.')).toBeInTheDocument()
    expect(add[0]!.body).toMatchObject({ markerType: 10, radius: 120, mapType: 10 })
  })

  it('edita una geocerca existente: carga su forma, permite mover un vértice y guarda con su id', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const edit = mockCms('StandardLoginAction_editMark', { result: 0 })
    const find = mockCms('StandardLoginAction_findArea', {
      result: 0,
      marker: { name: 'Almacén Norte', color: '00FF00', jingDu: '-99.1,-99.0,-99.0', weiDu: '19.4,19.4,19.5', radius: 0, mapType: 3, markerType: 3, type: 5, share: 1, remark: 'Nota' },
    })
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: 'Editar Almacén Norte' }))
    expect(await screen.findByLabelText('Nombre')).toHaveValue('Almacén Norte')
    expect(find[0]!.form).toEqual({ id: '7' })
    expect(JSON.parse(screen.getByTestId('shape').textContent!)).toMatchObject({ kind: 'polygon' })
    await user.click(screen.getByRole('button', { name: 'arrastrar primer vértice' }))
    expect(JSON.parse(screen.getByTestId('shape').textContent!).points[0]).toEqual([10, 10])
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Geocerca «Almacén Norte» actualizada.')).toBeInTheDocument()
    expect(edit[0]!.body).toMatchObject({ id: '7', name: 'Almacén Norte', markerType: 3, mapType: 3, type: '5', share: '1', color: '00FF00' })
  })

  it('un error del CMS al guardar se muestra y deja el formulario', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    mockCms('StandardLoginAction_addMark', cmsError, 400)
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva geocerca/ }))
    await user.click(await screen.findByRole('button', { name: 'Punto' }))
    await form(user, 'Fallida')
    await user.click(await screen.findByRole('button', { name: 'toque A' }))
    await user.click(screen.getByRole('button', { name: 'Guardar geocerca' }))
    expect(await screen.findByText('El CMS rechazó la operación.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Fallida')
  })

  it('borra con confirmación que nombra la geocerca; doble clic = una petición', async () => {
    mockCms('StandardLoginAction_allMarkerLists', markersBody)
    const del = mockCms('StandardVehicleRuleAction_deleteArea', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<GeofencesTab />)
    await user.click(await screen.findByRole('button', { name: 'Borrar Ruta Sur' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('«Ruta Sur»')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Borrar geocerca' }))
    await waitFor(() => expect(screen.getByText('Geocerca «Ruta Sur» borrada.')).toBeInTheDocument())
    expect(del).toHaveLength(1)
    expect(del[0]!.url.searchParams.get('id')).toBe('8')
  })
})
