import { http, HttpResponse, delay } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../test/server'
import { ApiError } from './ApiError'
import { cms } from './cms'
import { readCsrfToken, request, setUnauthorizedHandler } from './client'

afterEach(() => setUnauthorizedHandler(null))

describe('readCsrfToken', () => {
  // jsdom (http) descarta cookies __Host- (exigen Secure): se simula document.cookie.
  const withCookie = (value: string) =>
    vi.spyOn(document, 'cookie', 'get').mockReturnValue(value)
  afterEach(() => vi.restoreAllMocks())

  it('lee __Host-dvr_csrf', () => {
    withCookie('a=1; __Host-dvr_csrf=hostTok')
    expect(readCsrfToken()).toBe('hostTok')
  })
  it('cae a dvr_csrf si no hay prefijo', () => {
    withCookie('dvr_csrf=plainTok')
    expect(readCsrfToken()).toBe('plainTok')
  })
  it('prefiere __Host- cuando están ambas', () => {
    withCookie('dvr_csrf=plainTok; __Host-dvr_csrf=hostTok')
    expect(readCsrfToken()).toBe('hostTok')
  })
  it('devuelve undefined sin cookie', () => {
    withCookie('otra=1')
    expect(readCsrfToken()).toBeUndefined()
  })
})

describe('request', () => {
  it('envía CSRF en GET y en POST con la cookie dvr_csrf', async () => {
    document.cookie = 'dvr_csrf=tok123; Path=/'
    const seen: Array<string | null> = []
    server.use(
      http.get('/api/x', ({ request: r }) => {
        seen.push(r.headers.get('x-csrf-token'))
        return HttpResponse.json({ ok: true })
      }),
      http.post('/api/x', ({ request: r }) => {
        seen.push(r.headers.get('x-csrf-token'))
        return HttpResponse.json({ ok: true })
      }),
    )
    await request('/api/x')
    await request('/api/x', { method: 'POST', body: { a: 1 } })
    expect(seen).toEqual(['tok123', 'tok123'])
  })

  it('rechaza un POST sin cookie CSRF antes de salir a la red', async () => {
    const e = (await request('/api/x', { method: 'POST' }).catch((x) => x)) as ApiError
    expect(e).toBeInstanceOf(ApiError)
    expect(e.code).toBe('csrf_missing')
  })

  it('convierte errores {code,message} en ApiError con detalles', async () => {
    server.use(http.get('/api/x', () => HttpResponse.json({ code: 'cms_error', message: 'Falló', cmsResult: 7 }, { status: 422 })))
    const e = (await request('/api/x').catch((x) => x)) as ApiError
    expect(e).toMatchObject({ status: 422, code: 'cms_error', message: 'Falló', details: { cmsResult: 7 } })
  })

  it('tolera cuerpos de error que no son JSON', async () => {
    server.use(http.get('/api/x', () => new HttpResponse('<html>boom</html>', { status: 502 })))
    const e = (await request('/api/x').catch((x) => x)) as ApiError
    expect(e).toMatchObject({ status: 502, code: 'http_502' })
    expect(e.message).toMatch(/servidor/i)
  })

  it('una respuesta 200 no JSON es un error controlado', async () => {
    server.use(http.get('/api/x', () => new HttpResponse('hola', { status: 200 })))
    const e = (await request('/api/x').catch((x) => x)) as ApiError
    expect(e.code).toBe('invalid_response')
  })

  it('devuelve undefined en 204', async () => {
    server.use(http.get('/api/x', () => new HttpResponse(null, { status: 204 })))
    await expect(request('/api/x')).resolves.toBeUndefined()
  })

  it('aborta por timeout', async () => {
    server.use(http.get('/api/x', async () => {
      await delay('infinite')
      return HttpResponse.json({})
    }))
    const e = (await request('/api/x', { timeoutMs: 50 }).catch((x) => x)) as ApiError
    expect(e).toMatchObject({ status: 0, code: 'timeout' })
  })

  it('distingue la caída de red', async () => {
    server.use(http.get('/api/x', () => HttpResponse.error()))
    const e = (await request('/api/x').catch((x) => x)) as ApiError
    expect(e).toMatchObject({ code: 'network' })
    expect(e.isNetwork).toBe(true)
  })

  it('avisa del 401 salvo con ignore401', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    server.use(http.get('/api/x', () => HttpResponse.json({ code: 'session_expired', message: 'x' }, { status: 401 })))
    await request('/api/x').catch(() => {})
    await request('/api/x', { ignore401: true }).catch(() => {})
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('session_expired')
  })
})

describe('cms', () => {
  it('usa GET con parámetros en la query', async () => {
    let url = ''
    server.use(
      http.get('/api/cms/StandardApiAction_getDeviceStatus', ({ request: r }) => {
        url = r.url
        return HttpResponse.json({ result: 0 })
      }),
    )
    await cms('StandardApiAction_getDeviceStatus', { a: 1, b: undefined })
    expect(url).toContain('a=1')
    expect(url).not.toContain('b=')
  })

  it('usa POST con CSRF cuando se pide', async () => {
    document.cookie = 'dvr_csrf=t9; Path=/'
    let csrf: string | null = null
    server.use(
      http.post('/api/cms/StandardLoginAction_doIt', ({ request: r }) => {
        csrf = r.headers.get('x-csrf-token')
        return HttpResponse.json({ result: 0 })
      }),
    )
    await cms('StandardLoginAction_doIt', { a: 1 }, { post: true })
    expect(csrf).toBe('t9')
  })

  it('rechaza nombres de acción no válidos', () => {
    expect(() => cms('../admin')).toThrow(/no válida/)
  })
})
