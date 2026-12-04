import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { http, HttpResponse, type JsonBodyType } from 'msw'
import type { ReactElement } from 'react'
import { queryClient } from '../../shared/api/queryClient'
import { ToastViewport } from '../../shared/ui'
import { server } from '../../test/server'

export const act = (name: string) => `/api/cms/${name}`

export function renderWithProviders(ui: ReactElement) {
  document.cookie = 'dvr_csrf=t; Path=/'
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
      <ToastViewport />
    </QueryClientProvider>,
  )
}

/** Registra una respuesta JSON para una acción CMS (GET o POST) y devuelve las peticiones recibidas. */
export function mockCms(name: string, body: JsonBodyType | ((req: { url: URL; body: Record<string, unknown> | null }) => JsonBodyType), status = 200) {
  const calls: Array<{ url: URL; body: Record<string, unknown> | null }> = []
  const handler = async ({ request }: { request: Request }) => {
    const url = new URL(request.url)
    let parsed: Record<string, unknown> | null = null
    if (request.method === 'POST') parsed = (await request.json()) as Record<string, unknown>
    const call = { url, body: parsed }
    calls.push(call)
    return HttpResponse.json(typeof body === 'function' ? body(call) : body, { status })
  }
  server.use(http.get(act(name), handler), http.post(act(name), handler))
  return calls
}

export const cmsError = { code: 'cms_error', message: 'El CMS rechazó la operación.' }

export const vehiclesBody = {
  companys: [
    { id: 1, nm: 'Empresa Uno', pId: 0 },
    { id: 2, nm: 'Empresa Dos', pId: 0 },
  ],
  vehicles: [
    { id: 'ABC-123', nm: 'ABC-123', pid: 1 },
    { id: 'XYZ-999', nm: 'XYZ-999', pid: 2 },
  ],
}

export const markersBody = {
  markers: [
    { i: 7, n: 'Almacén Norte', m: 3, t: 0, s: 0, jingDu: '-99.1,-99.0,-99.0', weiDu: '19.4,19.4,19.5' },
    { i: 8, n: 'Ruta Sur', m: 4, t: 0, s: 1, jingDu: '-99.1,-99.0', weiDu: '19.0,19.1' },
    { i: 9, n: 'Región china', m: 3, t: 1, s: 2, jingDu: '1,2,3', weiDu: '1,2,3' },
  ],
}
