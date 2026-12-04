import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../../../test/server'
import { LivePlayerCell } from './LivePlayerCell'
import { acquireStream, activeStreams, MAX_STREAMS, resetStreamBudget } from './streamBudget'
import * as engines from './engines'
import { useState } from 'react'

const destroy = vi.fn()
let handlers: engines.EngineHandlers | undefined
beforeEach(() => {
  resetStreamBudget()
  destroy.mockClear()
  handlers = undefined
  vi.spyOn(engines, 'createEngine').mockImplementation(async (_k, _el, _u, h) => {
    handlers = h
    return { destroy }
  })
})
afterEach(() => vi.restoreAllMocks())

const live = (body: unknown = { url: '/api/media/flv?devIdno=D&channel=0&stream=1', type: 'flv' }, status = 200) =>
  server.use(http.get('/api/media/live', () => HttpResponse.json(body as object, { status })))

function Cell({ online = true, autoCloseMin, retryDelaysMs = [5, 5, 5] }: { online?: boolean; autoCloseMin?: number; retryDelaysMs?: number[] }) {
  const [active, setActive] = useState(false)
  return <LivePlayerCell devIdno="D" channel={0} title="Canal 1" stream={1} online={online} active={active} onActiveChange={setActive} autoCloseMin={autoCloseMin} retryDelaysMs={retryDelaysMs} />
}

describe('LivePlayerCell', () => {
  it('abre, reproduce y destruye el reproductor al detener y al desmontar', async () => {
    live()
    const { unmount } = render(<Cell />)
    await userEvent.click(screen.getByRole('button', { name: /Ver Canal 1/ }))
    await waitFor(() => expect(handlers).toBeDefined())
    expect(activeStreams()).toBe(1)
    act(() => handlers!.onPlaying())
    expect(await screen.findByText('En vivo')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Detener Canal 1/ }))
    await waitFor(() => expect(destroy).toHaveBeenCalledTimes(1))
    expect(activeStreams()).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: /Ver Canal 1/ }))
    await waitFor(() => expect(activeStreams()).toBe(1))
    unmount()
    expect(destroy).toHaveBeenCalledTimes(2)
    expect(activeStreams()).toBe(0)
  })

  it('equipo fuera de línea según el proxy: mensaje y sin reintentos', async () => {
    live({ code: 'device_unavailable', message: 'x', cmsResult: 45 }, 422)
    render(<Cell />)
    await userEvent.click(screen.getByRole('button', { name: /Ver/ }))
    expect(await screen.findByText(/fuera de línea o no responde/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Reintentar/ })).toBeInTheDocument()
    expect(engines.createEngine).not.toHaveBeenCalled()
  })

  it('429 del proxy: aviso de límite de 12', async () => {
    live({ code: 'too_many_streams', message: 'x' }, 429)
    render(<Cell />)
    await userEvent.click(screen.getByRole('button', { name: /Ver/ }))
    expect(await screen.findByText(/Ya hay 12 videos/)).toBeInTheDocument()
  })

  it('límite local de 12 streams sin llamar al proxy', async () => {
    const calls = vi.fn()
    server.use(http.get('/api/media/live', () => { calls(); return HttpResponse.json({}) }))
    const held = Array.from({ length: MAX_STREAMS }, () => acquireStream())
    render(<Cell />)
    await userEvent.click(screen.getByRole('button', { name: /Ver/ }))
    expect(await screen.findByText(/Ya hay 12 videos/)).toBeInTheDocument()
    expect(calls).not.toHaveBeenCalled()
    held.forEach((r) => r?.())
  })

  it('reintenta ante un error fatal y al agotar los intentos muestra el error', async () => {
    live()
    render(<Cell />)
    await userEvent.click(screen.getByRole('button', { name: /Ver/ }))
    for (let i = 0; i < 4; i++) {
      await waitFor(() => expect(engines.createEngine).toHaveBeenCalledTimes(i + 1))
      act(() => handlers!.onFatal('x'))
    }
    expect(await screen.findByText(/Se perdió la conexión/)).toBeInTheDocument()
    expect(destroy).toHaveBeenCalledTimes(4)
    expect(activeStreams()).toBe(0)
  })

  it('cierra solo por inactividad', async () => {
    live()
    render(<Cell autoCloseMin={0.001} />)
    await userEvent.click(screen.getByRole('button', { name: /Ver/ }))
    await waitFor(() => expect(handlers).toBeDefined())
    act(() => handlers!.onPlaying())
    expect(await screen.findByText(/inactividad/, undefined, { timeout: 4000 })).toBeInTheDocument()
    expect(destroy).toHaveBeenCalled()
  })

  it('con el equipo fuera de línea ofrece intentar de todos modos', () => {
    render(<Cell online={false} />)
    expect(screen.getByText('Equipo fuera de línea')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ver Canal 1/ })).toBeInTheDocument()
  })
})
