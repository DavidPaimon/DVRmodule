import { ApiError } from '../../shared/api/ApiError'
import { readCsrfToken, request } from '../../shared/api/client'
import { cms, type CmsParams } from '../../shared/api/cms'
import { rest } from '../../shared/api/rest'

/**
 * Endpoints del CMS. Los que llevan «/» son REST (`rest()` → `/api/rest/...`); el resto son acciones `*Action_*` (`cms()`).
 * Rutas verificadas contra `.analysis/mirror_auth` (JS de cada pantalla).
 */
export const ACTIONS = {
  // Listas y evidencia (REST)
  alarmList: 'report/StandardReportAlarmSuBiao_detail.action',
  alarmEvidence: 'report/StandardReportAlarmSuBiao_alarmEvidence.action',
  driverDetail: 'report/StandardReportAlarmSuBiao_driverDetail.action',
  companyArm: 'report/StandardReportAlarmSuBiao_getCompanyArmAnalyze.action',
  vehicleArm: 'report/StandardReportAlarmSuBiao_getVehicleArmAnalyze.action',
  driverArm: 'report/StandardReportAlarmSuBiao_getDriverArmAnalyze.action',
  vehicleTypeArm: 'report/ChuanBiaoVehicleTypeAlarmController/list',
  vehicleScore: 'report/StandardReportAlarmSuBiao_getVehicleScore.action',
  driverScore: 'report/StandardReportAlarmSuBiao_getDriverScore.action',
  companyPortrait: 'report/StandardReportAlarmSuBiao_getCompanyPortrait.action',
  driverGrade: 'report/StandardReportAlarmSuBiao_getDriverGrade.action',
  gradeStandard: 'report/StandardReportAlarmSuBiao_getGradeStandard.action',
  saveGradeStandard: 'report/StandardReportAlarmSuBiao_saveGradeStandard.action',
  companyReport: 'report/StandardReportAlarmSuBiao_getCompanySafetyReportEx.action',
  companyConReport: 'report/StandardReportAlarmSuBiao_getCompanyReportEx.action',
  vehicleReport: 'report/StandardReportAlarmSuBiao_getVehiSafetyReportEx.action',
  companyComplexReport: 'report/StandardReportAlarmSuBiao_getCompanyComplexReportEx.action',
  userKeyAlarm: 'report/StandardReportAlarmSuBiao_getUserKeyAlarm.action',
  unalarmedMileage: 'LastSafetyAlarm/list',
  // Apelaciones (REST)
  appealList: 'report/alarm_appeal/loadAppealPage',
  appealById: 'report/alarm_appeal/getAlarmAppealById',
  appealByGuid: 'report/alarm_appeal/getAlarmAppealByGuid',
  appealByGuidStr: 'report/alarm_appeal/getAlarmAppealByGuidStr',
  appealMerge: 'report/alarm_appeal/merge',
  appealSecond: 'report/alarm_appeal/saveSecondAppeal',
  appealAudit: 'report/alarm_appeal/audit',
  // Informes personalizados (REST)
  rptTasks: 'report/netSafeRpt/queryReportTask',
  rptQuery: 'report/netSafeRpt/queryDailyRpt',
  rptCreate: 'report/netSafeRpt/createDailyRpt',
  rptDownload: 'report/netSafeRpt/download',
  // Acciones `.action` (cms)
  mediaGallery: 'StandardReportMediaAction_performanceReportPhotoListSafe',
  saveAlarmHandle: 'StandardPositionAction_saveAlarmHandle',
  processingReport: 'StandardReportAlarmAction_rocessingReport',
  uploadHandleFile: 'StandardReportAlarmAction_uploadAlarmHandlingFileuq',
  ttsLast: 'StandardTTSAction_getLastMsg',
  ttsAdd: 'StandardTTSAction_addFixedTtsInfo',
  ttsDel: 'StandardTTSAction_delFixedTtsInfo',
  ticketList: 'StandardReportTicketHandleAction_loadTickePage',
  ticketRelation: 'StandardReportTicketHandleAction_loadTickeRelationPage',
  ticketGenerate: 'StandardReportTicketHandleAction_generateTicket',
  ticketHandleUpload: 'StandardReportTicketHandleAction_ticketHandleUpload',
  indexData: 'StandardLoginAction_loadIndexCommData',
  uploadAttach: 'WebuploaderAction_ajaxAttachAllFileUploadEx',
  uploadTicketImg: 'WebuploaderAction_uploadImgV1Ex',
} as const

type CallOpts = { post?: boolean; body?: unknown; signal?: AbortSignal; query?: CmsParams }

/** Despacha a `rest()` (ruta con «/») o `cms()` (acción). GET con `params` en query; con `post`/`body` va por POST. */
export function call<T = CmsEnvelope>(endpoint: string, params?: CmsParams, opts: CallOpts = {}): Promise<T> {
  const post = opts.post || opts.body !== undefined
  // Acciones que reciben parte en la URL y parte en el cuerpo (p. ej. `?tickteId=` + `{}`): `cms()` no lo permite.
  if (opts.query && !endpoint.includes('/')) return request<T>(`/api/cms/${endpoint}`, { method: 'POST', query: opts.query, body: opts.body ?? {}, signal: opts.signal })
  if (endpoint.includes('/')) return post ? rest<T>(endpoint, undefined, opts.body ?? params ?? {}) : rest<T>(endpoint, params)
  return cms<T>(endpoint, params, opts)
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
  const data = assertOk(await call<ListResponse>(action, { ...params, currentPage: page, pageRecords: size }, { post: true, signal }))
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
