import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../../test/server'
import { useAuth } from '../../auth/store'
import { VideoTab } from './VideoTab'
import * as engines from './player/engines'
import { resetStreamBudget, activeStreams } from './player/streamBudget'
import { makeVehicle, renderWithQuery } from './testUtils'

beforeEach(() => {
  resetStreamBudget()
  localStorage.clear()
  useAuth.setState({ me: { account: 'a', privileges: [], menu: [], flags: {}, serverVersion: 't' } as never })
  vi.spyOn(engines, 'createEngine').mockResolvedValue({ destroy: vi.fn() })
  server.use(http.get('/api/media/live', () => HttpResponse.json({ url: '/api/media/flv?x=1', type: 'flv' })))
})

describe('VideoTab', () => {
  it('cambia la rejilla, pagina canales y abre/cierra todos', async () => {
    renderWithQuery(<VideoTab vehicle={makeVehicle()} />)
    expect(screen.getAllByTestId(/^cell-/)).toHaveLength(4)
    await userEvent.click(screen.getByRole('radio', { name: '1' }))
    expect(screen.getAllByTestId(/^cell-/)).toHaveLength(1)
    expect(screen.getByText(/Canales 1 a 1 de 4/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Canales siguientes' }))
    expect(screen.getByTestId('cell-1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: '4' }))
    await userEvent.click(screen.getByRole('button', { name: /Ver todos/ }))
    await waitFor(() => expect(activeStreams()).toBe(4))
    await userEvent.click(screen.getByRole('button', { name: /Detener todos/ }))
    await waitFor(() => expect(activeStreams()).toBe(0))
    expect(localStorage.getItem('monitoreo.video.layout')).toBe('4')
  })

  it('calidad principal pide stream=0', async () => {
    const streams: string[] = []
    server.use(http.get('/api/media/live', ({ request }) => { streams.push(new URL(request.url).searchParams.get('stream')!); return HttpResponse.json({ url: '/x', type: 'flv' }) }))
    renderWithQuery(<VideoTab vehicle={makeVehicle()} />)
    await userEvent.click(screen.getByRole('radio', { name: /Principal/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Ver Canal 1 · Frontal' }))
    await waitFor(() => expect(streams).toEqual(['0']))
  })

  it('interfono visible pero deshabilitado con explicación', () => {
    renderWithQuery(<VideoTab vehicle={makeVehicle()} />)
    const b = screen.getByRole('button', { name: 'Interfono' })
    expect(b).toBeDisabled()
    expect(screen.getByText(/aún no admite audio de ida y vuelta/)).toBeInTheDocument()
  })

  it('sin cámaras y sin permiso muestran estados claros', () => {
    const none = makeVehicle({ devices: [{ id: 'D', sim: '', model: null, channels: 0, channelNames: [] }], channelCount: 0 })
    const { unmount } = renderWithQuery(<VideoTab vehicle={none} />)
    expect(screen.getByText('Sin cámaras')).toBeInTheDocument()
    unmount()
    useAuth.setState({ me: { account: 'a', privileges: [100], menu: [], flags: {}, serverVersion: 't' } as never })
    renderWithQuery(<VideoTab vehicle={makeVehicle()} />)
    expect(screen.getByText('Sin permiso de video')).toBeInTheDocument()
  })

  it('archivos: busca por día y lista; error muestra reintento', async () => {
    server.use(http.get('/api/media/files', () => HttpResponse.json({ result: 0, files: [{ file: '/a/b/foto1.jpg', len: 2048, chn: 1, beg: 1700000000, loc: 1 }, { nofile: 1 }] })))
    renderWithQuery(<VideoTab vehicle={makeVehicle()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Buscar archivos' }))
    expect(await screen.findByText('foto1.jpg')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar foto1.jpg' })).toBeInTheDocument()
    server.use(http.get('/api/media/files', () => HttpResponse.json({ code: 'upstream_timeout', message: 'x' }, { status: 504 })))
    await userEvent.click(screen.getByRole('button', { name: 'Buscar archivos' }))
    expect(await screen.findByText('No se pudo buscar')).toBeInTheDocument()
  })
})

describe('registro de slots', () => {
  it('register.tsx deja la pestaña Video, 6 acciones y el overlay', async () => {
    await import('./register')
    const { useLocationSlots } = await import('../location/slots')
    const { renderHook } = await import('@testing-library/react')
    const { result } = renderHook(() => useLocationSlots())
    expect(result.current.detailTabs.map((t) => t.id)).toContain('video')
    expect(result.current.detailActions.filter((a) => a.id.startsWith('video-'))).toHaveLength(6)
    expect(result.current.mapOverlays.map((o) => o.id)).toContain('video-streams')
  })
})
