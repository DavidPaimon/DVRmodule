import { ApiError } from './ApiError'

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  method?: Method
  query?: Record<string, string | number | boolean | undefined | null>
  body?: unknown
  /** Cuerpo `application/x-www-form-urlencoded` (el CMS lee `json=<JSON>` o campos sueltos en sus acciones de escritura). */
  form?: Record<string, string>
  timeoutMs?: number
  signal?: AbortSignal
  /** Permite enviar sin cookie CSRF (solo el login, que aún no la tiene). */
  skipCsrf?: boolean
  /** No tratar un 401 como sesión vencida (login y /me). */
  ignore401?: boolean
}

export const CSRF_COOKIE = 'dvr_csrf'
export const DEFAULT_TIMEOUT_MS = 15_000

type UnauthorizedHandler = (code: string) => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

export function readCsrfToken(): string | undefined {
  // En producción (cookies seguras) el servidor usa el prefijo __Host-.
  const hostName = `__Host-${CSRF_COOKIE}`
  const found = new Map<string, string>()
  for (const part of document.cookie.split(';')) {
    const [k = '', ...rest] = part.trim().split('=')
    if (k === hostName || k === CSRF_COOKIE) found.set(k, decodeURIComponent(rest.join('=')))
  }
  return found.get(hostName) ?? found.get(CSRF_COOKIE)
}

function buildUrl(path: string, query: RequestOptions['query']): string {
  if (!query) return path
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) qs.set(k, String(v))
  const s = qs.toString()
  return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path
}

const NON_JSON = Symbol('non-json')

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return NON_JSON
  }
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = { Accept: 'application/json' }

  // La pasarela al CMS exige el token también en GET: se envía siempre que exista.
  const csrf = readCsrfToken()
  if (csrf) headers['X-CSRF-Token'] = csrf
  else if (method !== 'GET' && !opts.skipCsrf) {
    throw new ApiError(0, 'csrf_missing', 'Tu sesión está incompleta. Vuelve a iniciar sesión.')
  }
  let body: string | undefined
  if (opts.form !== undefined) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
    body = new URLSearchParams(opts.form).toString()
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort()
    else opts.signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    let res: Response
    let data: unknown
    try {
      res = await fetch(buildUrl(path, opts.query), {
        method,
        headers,
        body,
        credentials: 'include',
        signal: controller.signal,
      })
      data = await readJson(res)
    } catch (e) {
      if (timedOut) throw new ApiError(0, 'timeout', 'El servidor tardó demasiado en responder.')
      if (opts.signal?.aborted) throw e
      throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
    }

    if (res.ok) {
      if (data === NON_JSON) throw new ApiError(res.status, 'invalid_response', 'El servidor devolvió una respuesta no válida.')
      return data as T
    }

    const obj = data && data !== NON_JSON && typeof data === 'object' ? (data as Record<string, unknown>) : {}
    const code = typeof obj.code === 'string' ? obj.code : `http_${res.status}`
    const message = typeof obj.message === 'string' ? obj.message : defaultMessage(res.status)
    const details = { ...obj }
    delete details.code
    delete details.message
    const error = new ApiError(res.status, code, message, details)
    if (res.status === 401 && !opts.ignore401) unauthorizedHandler?.(code)
    throw error
  } finally {
    clearTimeout(timer)
    opts.signal?.removeEventListener('abort', onExternalAbort)
  }
}

function defaultMessage(status: number): string {
  if (status === 401) return 'Tu sesión no es válida.'
  if (status === 403) return 'No tienes permiso para esta acción.'
  if (status >= 500) return 'El servidor no pudo completar la solicitud.'
  return 'No se pudo completar la solicitud.'
}
