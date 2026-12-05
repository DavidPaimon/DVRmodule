import { request } from '../../shared/api/client'
import type { CmsParams } from '../../shared/api/cms'
import { ApiError } from '../../shared/api/ApiError'

/** Escritura de una acción `.action`: el BFF envía el cuerpo como `json=<JSON>` (jsonPost, `json-field`) y los datos sueltos en la URL. */
export function cmsWrite<T = unknown>(action: string, query: CmsParams | undefined, data: unknown): Promise<T> {
  if (!/^[A-Za-z]+Action_[A-Za-z0-9_]+$/.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return request<T>(`/api/cms/${action}`, { method: 'POST', query, body: data, encoding: 'json-field' })
}

/** Escritura o lectura por formulario con campos sueltos (jsonPostEx del CMS). */
export function cmsForm<T = unknown>(action: string, fields: Record<string, string | number | undefined | null>): Promise<T> {
  return request<T>(`/api/cms/${action}`, { method: 'POST', body: clean(fields) })
}

/** Controladores REST del CMS (`/paramTaskController/list`…) por `/api/rest`, con campos de formulario. */
export function restForm<T = unknown>(path: string, fields: Record<string, string | number | undefined | null> = {}): Promise<T> {
  return request<T>(`/api/rest/${path.replace(/^\/+/, '')}`, { method: 'POST', body: clean(fields) })
}

/** Igual que `restForm` pero con `json=<JSON>` (jsonPost del CMS). */
export function restJson<T = unknown>(path: string, data: unknown): Promise<T> {
  return request<T>(`/api/rest/${path.replace(/^\/+/, '')}`, { method: 'POST', body: data, encoding: 'json-field' })
}

function clean(fields: Record<string, string | number | undefined | null>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]))
}

export interface Paged<T> {
  rows: T[]
  total: number
}

interface RawList<T> {
  infos?: T[]
  rows?: T[]
  list?: T[]
  pagination?: { totalRecords?: number }
  total?: number
}

export function toPaged<T>(r: RawList<T>): Paged<T> {
  const rows = r.infos ?? r.rows ?? r.list ?? []
  return { rows, total: r.pagination?.totalRecords ?? r.total ?? rows.length }
}

export const isNotFound = (e: unknown) => e instanceof ApiError && e.status === 404
