import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAdaptiveInterval } from './useAdaptiveInterval'

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  setVisibility('visible')
  vi.useRealTimers()
})

describe('useAdaptiveInterval', () => {
  it('ejecuta cada periodo y se limpia al desmontar', async () => {
    const cb = vi.fn()
    const { unmount } = renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000 }))
    await vi.advanceTimersByTimeAsync(3100)
    expect(cb).toHaveBeenCalledTimes(3)
    unmount()
    await vi.advanceTimersByTimeAsync(5000)
    expect(cb).toHaveBeenCalledTimes(3)
  })

  it('se pausa con la pestaña oculta y al volver ejecuta de inmediato', async () => {
    const cb = vi.fn()
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000 }))
    await vi.advanceTimersByTimeAsync(1100)
    expect(cb).toHaveBeenCalledTimes(1)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(cb).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('con pauseWhenHidden=false sigue en segundo plano', async () => {
    const cb = vi.fn()
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000, pauseWhenHidden: false }))
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(2100)
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('retrocede tras fallos y se recupera', async () => {
    let fail = true
    const cb = vi.fn(() => {
      if (fail) throw new Error('x')
    })
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000 }))
    await vi.advanceTimersByTimeAsync(1000) // 1.ª (falla) -> siguiente a 2 s
    await vi.advanceTimersByTimeAsync(1900)
    expect(cb).toHaveBeenCalledTimes(1)
    fail = false
    await vi.advanceTimersByTimeAsync(200) // 2.ª ok -> vuelve a 1 s
    expect(cb).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1000)
    expect(cb).toHaveBeenCalledTimes(3)
  })

  it('se detiene si stopOnError lo pide', async () => {
    const cb = vi.fn(() => {
      throw new Error('401')
    })
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000, stopOnError: () => true }))
    await vi.advanceTimersByTimeAsync(10_000)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('no programa nada deshabilitado ni con periodo 0', async () => {
    const cb = vi.fn()
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000, enabled: false }))
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 0 }))
    await vi.advanceTimersByTimeAsync(5000)
    expect(cb).not.toHaveBeenCalled()
  })

  it('immediate ejecuta al montar', async () => {
    const cb = vi.fn()
    renderHook(() => useAdaptiveInterval(cb, { intervalMs: 1000, immediate: true }))
    await vi.advanceTimersByTimeAsync(0)
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
