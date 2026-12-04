import { ApiError } from '../../../shared/api/ApiError'
import { cms, type CmsParams } from '../../../shared/api/cms'

/** El CMS a veces responde 200 con `result` distinto de 0: se trata como error. */
export function assertOk<T>(res: T): T {
  const r = res as { result?: unknown; message?: unknown } | null
  if (r && typeof r === 'object' && r.result !== undefined && Number(r.result) !== 0) {
    throw new ApiError(422, 'cms_error', typeof r.message === 'string' ? r.message : 'El servidor rechazó la operación.', { result: r.result })
  }
  return res
}

export const cmsRead = async <T>(action: string, params?: CmsParams, signal?: AbortSignal): Promise<T> =>
  assertOk(await cms<T>(action, params, { signal }))

export const cmsWrite = async <T>(action: string, params?: CmsParams): Promise<T> => assertOk(await cms<T>(action, params, { post: true }))

export function errorText(e: unknown, fallback = 'No se pudo completar la operación.'): string {
  if (e instanceof ApiError) return e.message || fallback
  return fallback
}

/** Consulta de configuración global compartida por ~25 pantallas. */
export const REPORT_CONFIG = 'StandardServerAction_reportConfig'
