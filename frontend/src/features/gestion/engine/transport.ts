import { ApiError } from '../../../shared/api/ApiError'
import { DEFAULT_TIMEOUT_MS, readCsrfToken, request } from '../../../shared/api/client'
import { queryClient } from '../../../shared/api/queryClient'
import { useAuth } from '../../auth/store'
import type { Row } from './types'

const ACTION_RE = /^[A-Za-z0-9]+Action_[A-Za-z0-9_]+$/
const REST_RE = /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*\/[A-Za-z0-9_]+(\.action)?$/

type Query = Record<string, string | number | boolean | undefined | null>

function expire(): void {
  if (useAuth.getState().status !== 'authenticated') return
  queryClient.clear()
  useAuth.setState({ status: 'anonymous', me: null, sessionExpired: true })
}

function qs(query?: Query): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null) p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

async function send<T>(url: string, init: { method: 'GET' | 'POST'; body?: string; contentType?: string; extraHeaders?: Record<string, string> }, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const csrf = readCsrfToken()
  if (csrf) headers['X-CSRF-Token'] = csrf
  else if (init.method !== 'GET') throw new ApiError(0, 'csrf_missing', 'Tu sesión está incompleta. Vuelve a iniciar sesión.')
  if (init.contentType) headers['Content-Type'] = init.contentType
  Object.assign(headers, init.extraHeaders)

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, DEFAULT_TIMEOUT_MS)
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    let res: Response
    let data: unknown
    try {
      res = await fetch(url, { method: init.method, headers, body: init.body, credentials: 'include', signal: controller.signal })
      const raw = await res.text()
      try {
        data = raw ? JSON.parse(raw) : undefined
      } catch {
        data = Symbol.for('non-json')
      }
    } catch (e) {
      if (timedOut) throw new ApiError(0, 'timeout', 'El servidor tardó demasiado en responder.')
      if (signal?.aborted) throw e
      throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
    }
    if (res.ok) {
      if (typeof data === 'symbol') throw new ApiError(res.status, 'invalid_response', 'El servidor devolvió una respuesta no válida.')
      return data as T
    }
    const obj = data && typeof data === 'object' ? (data as Row) : {}
    const code = typeof obj.code === 'string' ? obj.code : `http_${res.status}`
    const message = typeof obj.message === 'string' ? obj.message : 'No se pudo completar la solicitud.'
    const details = { ...obj }
    delete details.code
    delete details.message
    const err = new ApiError(res.status, code, message, details)
    if (res.status === 401) expire()
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

function cmsPath(action: string): string {
  if (!ACTION_RE.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return `/api/cms/${action}`
}

function restPath(path: string): string {
  if (!REST_RE.test(path)) throw new Error(`Ruta REST no válida: ${path}`)
  return `/api/rest/${path}`
}

/** Lectura por GET (la pasarela exige el token CSRF también aquí; `request` lo añade). */
export function cmsRead<T>(action: string, params?: Query, signal?: AbortSignal): Promise<T> {
  if (!ACTION_RE.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return request<T>(`/api/cms/${action}`, { query: params, signal })
}

/** Formulario `application/x-www-form-urlencoded`: los datos viajan en el cuerpo, nunca en la URL. */
export function postForm<T>(action: string, fields: Record<string, string>, query?: Query, opts: { rest?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const url = (opts.rest ? restPath(action) : cmsPath(action)) + qs(query)
  return send<T>(url, { method: 'POST', body: new URLSearchParams(fields).toString(), contentType: 'application/x-www-form-urlencoded' }, opts.signal)
}

/** Escritura clásica del CMS: un único campo `json=<objeto>`. */
export function postJsonField<T>(action: string, payload: unknown, query?: Query, opts: { rest?: boolean } = {}): Promise<T> {
  return postForm<T>(action, { json: JSON.stringify(payload) }, query, opts)
}

/** Cuerpo JSON crudo (endpoints REST nuevos del CMS). */
export function postBody<T>(path: string, payload: unknown, query?: Query): Promise<T> {
  return send<T>(restPath(path) + qs(query), { method: 'POST', body: JSON.stringify(payload ?? {}), contentType: 'application/json', extraHeaders: { 'X-Body-Encoding': 'json' } })
}

export function readRest<T>(path: string, query?: Query, signal?: AbortSignal): Promise<T> {
  return send<T>(restPath(path) + qs(query), { method: 'GET' }, signal)
}

export interface ListResult {
  rows: Row[]
  total: number
  /** `true` si el CMS devolvió todo y el motor pagina en el navegador. */
  local: boolean
}

export interface ListRequest {
  action: string
  rest?: boolean
  query?: Record<string, string>
  page: number
  rp: number
  params: Record<string, string>
}

/** Listado con paginación en el servidor; si el CMS no pagina, se pagina aquí. */
export async function fetchList(req: ListRequest, signal?: AbortSignal): Promise<ListResult> {
  const fields: Record<string, string> = {
    ...req.params,
    page: String(req.page),
    rp: String(req.rp),
    pagin: JSON.stringify({ currentPage: req.page, pageRecords: req.rp }),
  }
  const resp = await postForm<Row>(req.action, fields, req.query, { rest: req.rest, signal })
  const infos = Array.isArray(resp.infos) ? (resp.infos as Row[]) : []
  const pag = resp.pagination && typeof resp.pagination === 'object' ? (resp.pagination as Row) : null
  const total = pag && typeof pag.totalRecords === 'number' ? pag.totalRecords : null
  if (total !== null) return { rows: infos, total, local: false }
  const start = (req.page - 1) * req.rp
  return { rows: infos.slice(start, start + req.rp), total: infos.length, local: true }
}
