import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { delay, http, HttpResponse, type JsonBodyType } from 'msw'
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

export interface Call {
  url: URL
  /** `json=<JSON>` ya interpretado o, si no hay, los campos del formulario. */
  body: Record<string, unknown> | null
  /** Campos crudos del formulario. */
  form: Record<string, string> | null
}

async function readCall(request: Request): Promise<Call> {
  const url = new URL(request.url)
  if (request.method !== 'POST') return { url, body: null, form: null }
  const ctype = request.headers.get('content-type') ?? ''
  if (ctype.includes('application/json')) {
    const data = (await request.json()) as Record<string, unknown>
    if (request.headers.get('x-body-encoding') === 'json-field') return { url, body: data, form: { json: JSON.stringify(data) } }
    return { url, body: data, form: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])) }
  }
  const form = Object.fromEntries(new URLSearchParams(await request.text()))
  const body = form.json ? (JSON.parse(form.json) as Record<string, unknown>) : form
  return { url, body, form }
}

/** Registra una respuesta JSON para una ruta de la pasarela (GET o POST) y devuelve las peticiones recibidas. */
export function mockRoute(path: string, body: JsonBodyType | ((req: Call) => JsonBodyType), status = 200, delayMs = 0) {
  const calls: Call[] = []
  const handler = async ({ request }: { request: Request }) => {
    const call = await readCall(request)
    calls.push(call)
    if (delayMs) await delay(delayMs)
    return HttpResponse.json(typeof body === 'function' ? body(call) : body, { status })
  }
  server.use(http.get(path, handler), http.post(path, handler))
  return calls
}

export const mockCms = (name: string, body: JsonBodyType | ((req: Call) => JsonBodyType), status = 200, delayMs = 0) => mockRoute(act(name), body, status, delayMs)
export const mockRest = (path: string, body: JsonBodyType | ((req: Call) => JsonBodyType), status = 200) => mockRoute(`/api/rest${path}`, body, status)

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
