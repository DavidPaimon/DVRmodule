import { delay, http, HttpResponse } from 'msw'
import menu from '../features/navigation/__fixtures__/menu.json'

/** Contrato del backend simulado: usuarios `admin`/`admin123`, `bloqueado` (429) y `caido` (502). */
let session: string | null = null

export const resetMockSession = () => {
  session = null
}

export const handlers = [
  http.post('/api/auth/login', async ({ request }) => {
    const { account, password } = (await request.json()) as { account: string; password: string }
    await delay(300)
    if (account === 'bloqueado') return HttpResponse.json({ code: 'too_many_attempts', message: 'Demasiados intentos', retryAfter: 10 }, { status: 429 })
    if (account === 'caido') return HttpResponse.json({ code: 'upstream_unavailable', message: 'Servidor no disponible' }, { status: 502 })
    if (account !== 'admin' || password !== 'admin123') {
      return HttpResponse.json({ code: 'invalid_credentials', message: 'Credenciales inválidas' }, { status: 401 })
    }
    session = account
    return HttpResponse.json({ account, csrfToken: 'mock-csrf' }, { headers: { 'Set-Cookie': 'dvr_csrf=mock-csrf; Path=/' } })
  }),
  http.post('/api/auth/logout', () => {
    session = null
    return new HttpResponse(null, { status: 204 })
  }),
  http.get('/api/auth/me', async () => {
    await delay(150)
    if (!session) return HttpResponse.json({ code: 'unauthenticated', message: 'Sin sesión' }, { status: 401 })
    return HttpResponse.json({ account: session, privileges: [], menu, flags: {}, serverVersion: 'mock' })
  }),
  http.get('/api/cms/:action', ({ request }) => {
    if (!session) return HttpResponse.json({ code: 'session_expired', message: 'Sesión vencida' }, { status: 401 })
    if (!request.headers.get('x-csrf-token')) return HttpResponse.json({ code: 'csrf_invalid', message: 'Falta el token CSRF' }, { status: 403 })
    return HttpResponse.json({ result: 0 })
  }),
]
