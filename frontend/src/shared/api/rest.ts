import { request, type BodyEncoding } from './client'
import type { CmsParams } from './cms'

/** REST no-.action del CMS (`/report/...`, `/LastSafetyAlarm/list`, …) por `/api/rest/{ruta}`. */
export function rest<T>(path: string, params?: CmsParams, body?: unknown, encoding?: BodyEncoding): Promise<T> {
  const url = `/api/rest/${path.replace(/^\/+/, '')}`
  return body === undefined ? request<T>(url, { method: 'GET', query: params }) : request<T>(url, { method: 'POST', query: params, body, encoding })
}
