import { request, type RequestOptions } from './client'
import type { CmsParams } from './cms'

/** Acepta también los reportes (`StandardReportAlarmSuBiao_*`), que cms.ts no admite. La pasarela debe permitirlos (ver reporte). */
const ACTION_RE = /^Standard[A-Za-z]*_[A-Za-z0-9_]+$/

/**
 * POST a la pasarela con los parámetros en la query (así los lee CMSV6, igual que `json=`).
 * Las lecturas de reportes de CMSV6 son POST; las escrituras también: quien llame decide si confirma antes.
 */
export function cmsPost<T>(action: string, params?: CmsParams, opts: Omit<RequestOptions, 'query' | 'method'> = {}): Promise<T> {
  if (!ACTION_RE.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return request<T>(actionPath(action), { ...opts, method: 'POST', query: params })
}

/** Acciones que CMSV6 sirve bajo `/report/` (no en la raíz): van por la pasarela REST `/api/rest/report/<acción>.action`. */
const REPORT_ACTION_RE = /^(StandardReportAlarmSuBiao_|StandardZHScreenAction_|StandardTrackAction_(query|gpstrackExcel)$|StandardVideoTrackAction_listMonthValidMediaDays$)/

export function actionPath(action: string): string {
  return REPORT_ACTION_RE.test(action) ? `/api/rest/report/${action}.action` : `/api/cms/${action}`
}

/** CMSV6 responde `{result:0}` si salió bien; cualquier otro valor es un error de negocio. */
export class CmsResultError extends Error {
  readonly result: number
  constructor(result: number, message?: string) {
    super(message ?? (result === 111002 || result === 5 || result === 7 ? 'Tu sesión venció. Vuelve a iniciar sesión.' : `El servidor rechazó la operación (código ${result}).`))
    this.name = 'CmsResultError'
    this.result = result
  }
}

/** Lanza `CmsResultError` si la respuesta trae `result` distinto de 0. */
export function assertResultOk<T>(raw: T): T {
  const r = raw && typeof raw === 'object' ? (raw as { result?: unknown }).result : undefined
  if (typeof r === 'number' && r !== 0) throw new CmsResultError(r)
  return raw
}
