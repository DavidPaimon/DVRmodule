import { ApiError } from '../../../shared/api/ApiError'
import { cms, type CmsParams } from '../../../shared/api/cms'
import { request } from '../../../shared/api/client'
import { rest } from '../../../shared/api/rest'

/** El CMS a veces responde 200 con `result` distinto de 0: se trata como error. */
export function assertOk<T>(res: T): T {
  const r = res as { result?: unknown; message?: unknown } | null
  if (r && typeof r === 'object' && !Array.isArray(r) && r.result !== undefined && Number(r.result) !== 0) {
    throw new ApiError(422, 'cms_error', typeof r.message === 'string' ? r.message : 'El servidor rechazó la operación.', { result: r.result })
  }
  return res
}

export const cmsRead = async <T>(action: string, params?: CmsParams, signal?: AbortSignal): Promise<T> =>
  assertOk(await cms<T>(action, params, { signal }))

const ACTION_RE = /^[A-Za-z]+Action_[A-Za-z0-9_]+$/

/** Escritura: el cuerpo viaja como JSON (con objetos anidados) y, si el CMS lo espera, parte de los datos va en la query. */
export const cmsWrite = async <T>(action: string, body: Record<string, unknown> = {}, query?: CmsParams): Promise<T> => {
  if (!query) return assertOk(await cms<T>(action, undefined, { body }))
  if (!ACTION_RE.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return assertOk(await request<T>(`/api/cms/${action}`, { method: 'POST', query, body }))
}

export const restRead = async <T>(path: string, params?: CmsParams, body?: unknown): Promise<T> => assertOk(await rest<T>(path, params, body))
export const restWrite = async <T>(path: string, body: unknown = {}, params?: CmsParams): Promise<T> => assertOk(await rest<T>(path, params, body))

export function errorText(e: unknown, fallback = 'No se pudo completar la operación.'): string {
  if (e instanceof ApiError) return e.message || fallback
  return fallback
}

/** Consulta de configuración global compartida por ~25 pantallas. */
export const REPORT_CONFIG = 'StandardServerAction_reportConfig'

/** Filas de una respuesta de lista: el CMS usa `infos`, `data` (arreglo u objeto con `records`/`rows`/`list`). */
export function extractRows(res: unknown, key = 'infos'): Array<Record<string, unknown>> {
  const r = res as Record<string, unknown> | unknown[] | null | undefined
  if (Array.isArray(r)) return r as Array<Record<string, unknown>>
  if (!r || typeof r !== 'object') return []
  const pick = (o: Record<string, unknown>): unknown[] | undefined => {
    for (const k of [key, 'infos', 'records', 'rows', 'list', 'items']) if (Array.isArray(o[k])) return o[k] as unknown[]
    return undefined
  }
  const direct = pick(r)
  if (direct) return direct as Array<Record<string, unknown>>
  const d = r.data
  if (Array.isArray(d)) return d as Array<Record<string, unknown>>
  if (d && typeof d === 'object') return (pick(d as Record<string, unknown>) ?? []) as Array<Record<string, unknown>>
  return []
}
