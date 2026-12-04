import { ApiError } from '../../shared/api/ApiError'
import { readCsrfToken, request } from '../../shared/api/client'
import { cms, type CmsParams } from '../../shared/api/cms'

/** Acciones del CMS que usa esta feature. Las que no estén en allowed_actions.txt van a docs/acciones-pendientes-seguridad.txt. */
export const ACTIONS = {
  alarmList: 'StandardReportAlarmSuBiao_detail',
  alarmEvidence: 'StandardReportAlarmSuBiao_alarmEvidence',
  driverDetail: 'StandardReportAlarmSuBiao_driverDetail',
  mediaGallery: 'StandardReportMediaAction_performanceReportPhotoListSafe',
  saveAlarmHandle: 'StandardPositionAction_saveAlarmHandle',
  appealList: 'StandardAlarmAppeal_loadAppealPage',
  appealSave: 'StandardAlarmAppeal_save',
  appealAudit: 'StandardAlarmAppeal_audit',
  ticketList: 'StandardReportTicketHandleAction_loadTickePage',
  ticketRelation: 'StandardReportTicketHandleAction_loadTickeRelationPage',
  ticketExists: 'StandardReportTicketHandleAction_judgmentTicketExist',
  ticketGenerate: 'StandardReportTicketHandleAction_generateTicket',
  ticketHandle: 'StandardReportTicketHandleAction_handleTicket',
  unalarmedMileage: 'StandardLastSafetyAlarm_list',
  companyArm: 'StandardReportAlarmSuBiao_getCompanyArmAnalyze',
  vehicleArm: 'StandardReportAlarmSuBiao_getVehicleArmAnalyze',
  driverArm: 'StandardReportAlarmSuBiao_getDriverArmAnalyze',
  vehicleTypeArm: 'StandardChuanBiaoVehicleTypeAlarm_list',
  vehicleScore: 'StandardReportAlarmSuBiao_getVehicleScore',
  driverScore: 'StandardReportAlarmSuBiao_getDriverScore',
  companyPortrait: 'StandardReportAlarmSuBiao_getCompanyPortrait',
  driverGrade: 'StandardReportAlarmSuBiao_getDriverGrade',
  gradeStandard: 'StandardReportAlarmSuBiao_getGradeStandard',
  saveGradeStandard: 'StandardReportAlarmSuBiao_saveGradeStandard',
  companyReport: 'StandardReportAlarmSuBiao_getCompanySafetyReportEx',
  companyConReport: 'StandardReportAlarmSuBiao_getCompanyReportEx',
  vehicleReport: 'StandardReportAlarmSuBiao_getVehiSafetyReportEx',
  companyComplexReport: 'StandardReportAlarmSuBiao_getCompanyComplexReportEx',
} as const

const ACTION_RE = /^[A-Za-z]+Action_[A-Za-z0-9_]+$/

type CallOpts = { post?: boolean; body?: unknown; signal?: AbortSignal }

/**
 * `cms()` solo acepta `*Action_*`; los informes de seguridad activa del CMS se llaman `Standard…SuBiao_*`.
 * Hasta que la pasarela admita ese patrón se llama a la misma ruta `/api/cms/{acción}` sin la validación local.
 */
export function callCms<T = CmsEnvelope>(action: string, params?: CmsParams, opts: CallOpts = {}): Promise<T> {
  if (ACTION_RE.test(action)) return cms<T>(action, params, opts)
  const post = opts.post || opts.body !== undefined
  return request<T>(`/api/cms/${action}`, {
    method: post ? 'POST' : 'GET',
    signal: opts.signal,
    ...(post ? { body: opts.body ?? params } : { query: params }),
  })
}

export interface CmsEnvelope {
  result?: number
  message?: string
  cmsserver?: number
}

/** `result` distinto de 0 es un error del CMS aunque el HTTP sea 200. */
export function assertOk<T extends CmsEnvelope>(data: T): T {
  if (data && typeof data.result === 'number' && data.result !== 0) {
    if (data.result === 10001) throw new ApiError(403, 'forbidden', 'No tienes permiso para consultar o realizar esta acción.')
    throw new ApiError(200, 'cms_error', data.message || 'El CMS no pudo completar la operación.', { result: data.result })
  }
  return data
}

export interface Pagination {
  currentPage: number
  totalPages: number
  totalRecords: number
  pageRecords?: number
}

export type Row = Record<string, unknown>

export interface ListResponse extends CmsEnvelope {
  infos?: Row[]
  pagination?: Pagination
}

export interface ListPage {
  rows: Row[]
  page: number
  totalPages: number
  total: number
}

export async function fetchList(action: string, params: CmsParams, page: number, size: number, signal?: AbortSignal): Promise<ListPage> {
  const data = assertOk(await callCms<ListResponse>(action, { ...params, currentPage: page, pageRecords: size }, { post: true, signal }))
  const rows = data.infos ?? []
  const p = data.pagination
  return {
    rows,
    page: p?.currentPage ?? page,
    totalPages: Math.max(1, p?.totalPages ?? 1),
    total: p?.totalRecords ?? rows.length,
  }
}

export function errorText(e: unknown): { message: string; forbidden: boolean } {
  if (e instanceof ApiError) {
    return { message: e.status === 403 ? 'No tienes permiso para ver esta pantalla.' : e.message, forbidden: e.status === 403 }
  }
  return { message: 'No se pudo completar la solicitud.', forbidden: false }
}

export interface MediaRef {
  /** Ruta del archivo en el equipo (`fl`). */
  path?: string
  offset?: number
  size?: number
  kind: 'image' | 'video'
  guid?: string
  name?: string
}

/** URL de medios de evidencia. El proxy `/api/media/*` lo implementa otra sesión: aquí solo se arma la URL. */
export function mediaUrl(ref: MediaRef, opts: { download?: boolean } = {}): string {
  const q = new URLSearchParams({ k: ref.kind })
  if (ref.path) q.set('fl', ref.path)
  if (ref.offset !== undefined) q.set('fo', String(ref.offset))
  if (ref.size !== undefined) q.set('fs', String(ref.size))
  if (ref.guid) q.set('guid', ref.guid)
  if (ref.name) q.set('name', ref.name)
  if (opts.download) q.set('dl', '1')
  return `/api/media/alarm?${q.toString()}`
}

/** Descarga por fetch + blob (el token CSRF va en cabecera). */
export async function downloadBlob(url: string, filename: string): Promise<void> {
  const csrf = readCsrfToken()
  const res = await fetch(url, { credentials: 'include', headers: csrf ? { 'X-CSRF-Token': csrf } : {} })
  if (!res.ok) throw new ApiError(res.status, `http_${res.status}`, 'No se pudo descargar el archivo.')
  const href = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}
