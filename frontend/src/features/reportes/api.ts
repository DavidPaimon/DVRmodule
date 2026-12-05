import { ApiError } from '../../shared/api/ApiError'
import { readCsrfToken } from '../../shared/api/client'
import { useAuth } from '../auth/store'

const ACTION_RE = /^[A-Za-z0-9]+(?:Action|Acction|SuBiao)_[A-Za-z0-9_]+$/
const REST_RE = /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*\/[A-Za-z0-9_]+(\.action)?$/

/** Destino de una consulta: acción del CMS o ruta REST (contiene «/»). */
export const isRestTarget = (t: string): boolean => t.includes('/')
const TIMEOUT_MS = 60_000

export type FormParams = Record<string, string | number | boolean | undefined | null>

export interface ReportPageData {
  rows: Array<Record<string, unknown>>
  total: number
  totalPages: number
  pageSize: number
  page: number
}

function formBody(params: FormParams): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) qs.set(k, String(v))
  return qs.toString()
}

/** POST de formulario a la pasarela (los reportes del CMS no leen JSON). */
export async function postForm(action: string, params: FormParams, opts: { signal?: AbortSignal; query?: FormParams } = {}): Promise<Response> {
  if (!(isRestTarget(action) ? REST_RE : ACTION_RE).test(action)) throw new ApiError(0, 'invalid_action', 'Este reporte no se puede consultar desde la pasarela.')
  const csrf = readCsrfToken()
  if (!csrf) throw new ApiError(0, 'csrf_missing', 'Tu sesión está incompleta. Vuelve a iniciar sesión.')
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, TIMEOUT_MS)
  const onAbort = () => controller.abort()
  opts.signal?.addEventListener('abort', onAbort, { once: true })
  const qs = opts.query ? formBody(opts.query) : ''
  try {
    const res = await fetch(`${isRestTarget(action) ? '/api/rest/' : '/api/cms/'}${action}${qs ? `?${qs}` : ''}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-CSRF-Token': csrf, Accept: 'application/json, */*' },
      body: formBody(params),
      signal: controller.signal,
    })
    if (res.ok) return res
    let obj: Record<string, unknown> = {}
    try {
      obj = (await res.json()) as Record<string, unknown>
    } catch {
      /* cuerpo no JSON */
    }
    const code = typeof obj.code === 'string' ? obj.code : `http_${res.status}`
    const message = typeof obj.message === 'string' ? obj.message : 'No se pudo completar la solicitud.'
    if (res.status === 401) void useAuth.getState().bootstrap()
    throw new ApiError(res.status, code, message, obj)
  } catch (e) {
    if (e instanceof ApiError) throw e
    if (timedOut) throw new ApiError(0, 'timeout', 'El servidor tardó demasiado en responder. Prueba con un rango más corto.')
    if (opts.signal?.aborted) throw e
    throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
  } finally {
    clearTimeout(timer)
    opts.signal?.removeEventListener('abort', onAbort)
  }
}

const asNumber = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Normaliza las dos formas de respuesta paginada del CMS (`infos`+`pagination` y flexigrid `rows`+`total`). */
export function normalizePage(json: unknown, requestedPage: number): ReportPageData {
  const o = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>
  const list = [o.infos, o.rows, o.data, o.list].find(Array.isArray) as Array<Record<string, unknown>> | undefined
  const rows = (list ?? []).filter((r) => r && typeof r === 'object')
  const pg = (o.pagination && typeof o.pagination === 'object' ? o.pagination : {}) as Record<string, unknown>
  const total = asNumber(pg.totalRecords, asNumber(o.total, rows.length))
  const pageSize = asNumber(pg.pageRecords, rows.length || 10) || 10
  const totalPages = asNumber(pg.totalPages, Math.max(1, Math.ceil(total / pageSize)))
  return { rows, total, totalPages, pageSize, page: asNumber(pg.currentPage, requestedPage) }
}

export async function fetchReportPage(action: string, params: FormParams, page: number, signal?: AbortSignal): Promise<ReportPageData> {
  const res = await postForm(action, { ...params, page, rp: 15, sortname: '', sortorder: '' }, { signal })
  let json: unknown
  try {
    json = await res.json()
  } catch {
    throw new ApiError(res.status, 'invalid_response', 'El servidor devolvió una respuesta no válida.')
  }
  return normalizePage(json, page)
}

export type ExportOutcome = { kind: 'queued' } | { kind: 'file'; filename: string }

/** Pide la exportación. El CMS normalmente encola el trabajo (`result==0`); si devolviera el archivo se descarga con fetch+blob. */
export async function requestExport(action: string, params: FormParams, exportType: 1 | 2 | 3): Promise<ExportOutcome> {
  const res = await postForm(action, { ...params, xzOrPage: 1 }, { query: { exportType, excelType: exportType === 1 ? 1 : undefined } })
  const ctype = res.headers.get('content-type') ?? ''
  const attachment = /attachment/i.test(res.headers.get('content-disposition') ?? '')
  if (attachment || (!ctype.includes('json') && !ctype.startsWith('text/'))) {
    const blob = await res.blob()
    const name = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(res.headers.get('content-disposition') ?? '')?.[1]
    const filename = name ? decodeURIComponent(name) : `reporte.${exportType === 1 ? 'xlsx' : exportType === 2 ? 'csv' : 'pdf'}`
    saveBlob(blob, filename)
    return { kind: 'file', filename }
  }
  let json: Record<string, unknown> = {}
  try {
    json = (await res.json()) as Record<string, unknown>
  } catch {
    /* un cuerpo vacío también significa «encolado» en el CMS */
  }
  if (json.result !== undefined && json.result !== 0) throw new ApiError(res.status, 'export_failed', 'El servidor no pudo preparar la exportación.')
  return { kind: 'queued' }
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
