import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AppRoutes } from '../app/routes'
import menu from '../features/navigation/__fixtures__/menu.json'
import { useAuth } from '../features/auth/store'
import { queryClient } from '../shared/api/queryClient'
import type { MenuNode, Me } from '../shared/api/types'
import { server } from './server'

export const fullMenu = menu as MenuNode[]

export const meBody = (over: Partial<Me> = {}): Me => ({
  account: 'admin',
  privileges: [],
  menu: fullMenu,
  flags: {},
  serverVersion: 'test',
  ...over,
})

export function mockMe(body: Partial<Me> | null, status = 200) {
  server.use(
    http.get('/api/auth/me', () =>
      body === null
        ? HttpResponse.json({ code: 'unauthenticated', message: 'Sin sesión' }, { status: 401 })
        : HttpResponse.json(meBody(body), { status }),
    ),
  )
}

export function LocationProbe() {
  const l = useLocation()
  return <output data-testid="location">{l.pathname + l.search}</output>
}

/** Empresas y vehículos vacíos: los reportes (VehiclePicker) los piden al montar. */
export function mockVehicleOptions() {
  server.use(
    http.get('/api/cms/StandardLoginAction_loadCompanyList', () => HttpResponse.json({ result: 0, companys: [] })),
    http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', () => HttpResponse.json({ result: 0, vehicles: [] })),
  )
}

export function renderApp(path = '/') {
  mockVehicleOptions()
  useAuth.setState({ status: 'idle', me: null, sessionExpired: false, error: null })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
