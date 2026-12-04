import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { server } from '../../../test/server'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { useMonitorVehicles } from './useMonitorVehicles'
import { reverseGeocode, clearGeocodeCache } from './geocode'

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>

describe('useMonitorVehicles', () => {
  it('carga flota y estados y los fusiona por dispositivo', async () => {
    server.use(...monitoreoHandlers({ size: 30 }))
    const { result } = renderHook(() => useMonitorVehicles({ gpsIntervalSec: 0 }), { wrapper })
    await waitFor(() => expect(result.current.vehicles.length).toBe(30))
    await waitFor(() => expect(result.current.statusUpdatedAt).toBeGreaterThan(0))
    expect(result.current.vehicles.some((v) => v.live.online)).toBe(true)
    expect(result.current.teams.length).toBeGreaterThan(0)
    expect(result.current.isError).toBe(false)
  })

  it('error al cargar la flota se expone y se puede reintentar', async () => {
    server.use(http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'CMS caído' }, { status: 502 })))
    const { result } = renderHook(() => useMonitorVehicles({ fleet: { refresh: false }, poll: false }), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true), { timeout: 10_000 })
    expect((result.current.error as Error).message).toBe('CMS caído')
  })

  it('si fallan los estados, conserva los vehículos y marca statusError', async () => {
    server.use(
      http.get('/api/cms/StandardPositionAction_statusEx', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'sin estados' }, { status: 502 })),
      ...monitoreoHandlers({ size: 10 }),
    )
    const { result } = renderHook(() => useMonitorVehicles({ poll: false, gpsIntervalSec: 0 }), { wrapper })
    await waitFor(() => expect(result.current.statusError).not.toBeNull(), { timeout: 10_000 })
    expect(result.current.vehicles).toHaveLength(10)
    expect(result.current.vehicles.every((v) => v.live.state === 'offline')).toBe(true)
  })
})

describe('reverseGeocode', () => {
  it('resuelve, cachea y no repite fallos inmediatos', async () => {
    clearGeocodeCache()
    let calls = 0
    server.use(http.get('/api/cms/StandardReportAlarmAction_analysisLocation', () => {
      calls++
      return HttpResponse.json({ result: 0, mapLocation: [{ address: 'Carrera 1' }] })
    }))
    expect(await reverseGeocode(7.1, -73.1)).toBe('Carrera 1')
    expect(await reverseGeocode(7.1, -73.1)).toBe('Carrera 1')
    expect(calls).toBe(1)

    server.use(http.get('/api/cms/StandardReportAlarmAction_analysisLocation', () => {
      calls++
      return HttpResponse.json({ code: 'x', message: 'x' }, { status: 502 })
    }))
    expect(await reverseGeocode(8, -74)).toBeNull()
    expect(await reverseGeocode(8, -74)).toBeNull()
    expect(calls).toBe(2)
  })
})
