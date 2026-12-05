import { ApiError } from '../../shared/api/ApiError'
import { cms } from '../../shared/api/cms'
import { rest } from '../../shared/api/rest'
import { cmsWrite, restForm, restJson, toPaged, type Paged } from './transport'

export type Row = Record<string, unknown>
export const OPS_PAGE = 20

export const str = (v: unknown): string => (v === undefined || v === null ? '' : String(v))
export const rowId = (r: Row): string => str(r.id)

// ---- Controladores «ops» (`/api/rest`, cuerpo de formulario; `page` y `rp` son los de flexigrid) ----
// Los nombres de los filtros de listas y de informes salen de paramTask.js / remoteUpgradeTask.js; los que GridPlus
// compone (page, rp) y las claves de pageType de los informes se confirman con datos vivos.
export async function opsList(path: string, params: Record<string, string | number | undefined>, page: number): Promise<Paged<Row>> {
  return toPaged<Row>(await restForm<Parameters<typeof toPaged<Row>>[0]>(path, { ...params, page, rp: OPS_PAGE }))
}
export const opsDelete = (path: string, id: string) => restForm(path, { id })

export type PermitKind = { list: string; save: string; saveIdsField: 'vehiIds' | 'commandIds'; type: 1 | 2 }

export const PARAM_PERMIT: Record<'vehicles' | 'commands', PermitKind> = {
  vehicles: { list: '/paramTaskController/loadPermit', save: '/paramTaskController/permit', saveIdsField: 'vehiIds', type: 1 },
  commands: { list: '/paramTaskController/loadPermit', save: '/paramTaskController/permit', saveIdsField: 'commandIds', type: 2 },
}
export const REMOTE_PERMIT: PermitKind = { list: '/remoteUpgradeTaskController/loadPermit', save: '/remoteUpgradeTaskController/permit', saveIdsField: 'vehiIds', type: 1 }
export const OM_PERMIT: PermitKind = { list: '/maintenance/loadPermit', save: '/maintenance/updateVehicle', saveIdsField: 'vehiIds', type: 1 }

/** `permit` es el estado de la lista desde la que se actúa: 0 (no autorizados) autoriza, 1 (autorizados) retira. `ids` = «*» aplica a todo el filtro. */
export async function permitList(kind: PermitKind, taskId: string, o: { permit: '0' | '1'; nameLike?: string; page: number }): Promise<Paged<Row>> {
  return opsList(kind.list, { permit: o.permit, vehicleType: -1, taskId, type: kind.type, nameLike: o.nameLike || undefined }, o.page)
}
export const permitSave = (kind: PermitKind, taskId: string, permit: '0' | '1', ids: string, nameLike?: string) =>
  restForm(kind.save, { vehicleType: -1, permit, nameLike, type: kind.type, [kind.saveIdsField]: ids, taskId })

// ---- Tareas de parámetros ----
export interface ParamTaskInput {
  id?: string
  taskName: string
  taskType: string
  beginTime: string
  endTime: string
  taskRemark: string
}
export const saveParamTask = (v: ParamTaskInput) => restForm('/paramTaskController/merge', { ...v })

// ---- Actualización remota ----
export type RemoteTaskInput = Record<string, string>
export const saveRemoteTask = (v: RemoteTaskInput) => restForm('/remoteUpgradeTaskController/merge', v)

// ---- Tareas OM (mantenimiento) ----
export interface OmInput {
  id?: string
  maintenanceName: string
  type: string
  taskContent: string
  taskDescribe: string
  taskFileUrl: string
}
/** Alta `/maintenance/save`, edición `/maintenance/update`: ambas por jsonPost (`json=`). */
export const saveOm = (v: OmInput) => restJson(v.id ? '/maintenance/update' : '/maintenance/save', v)

// ---- Actualización automática (AutoUpgrade / SuBiao) ----
export type UpgradeVariant = 'normal' | 'subiao'
const up = (v: UpgradeVariant) => (v === 'subiao' ? 'StandardUpgradeSuBiaoAction' : 'StandardUpgradeAction')

export interface UpgradeRow {
  id: number
  nm?: string
  vsr?: string
  vid?: number | string
  type?: number | string
}

export async function listUpgrades(v: UpgradeVariant, o: { name?: string; type?: string; page: number }): Promise<Paged<UpgradeRow>> {
  return toPaged<UpgradeRow>(await cms(`${up(v)}_loadUpgrades`, { page: o.page, rp: OPS_PAGE, name: o.name || undefined, type: o.type || undefined }))
}
export async function findUpgrade(v: UpgradeVariant, id: number): Promise<Row> {
  const r = await cms<{ upgrade?: Row }>(`${up(v)}_findUpgrade`, { id })
  if (!r.upgrade) throw new ApiError(404, 'not_found', 'La tarea ya no existe.')
  return r.upgrade
}
/** jsonPost: `begin` y `end` viajan como instantes ISO (el cliente web serializa objetos Date). */
export const saveUpgrade = (v: UpgradeVariant, data: Row) => cmsWrite(`${up(v)}_mergeUpgrade`, undefined, data)
export const deleteUpgrade = (v: UpgradeVariant, id: number) => cms(`${up(v)}_deleteUpgrade`, { id })

export interface UpgradeVehicle {
  id: string
  plate: string
  version: string
  status: string
}
export async function listUpgradeVehicles(v: UpgradeVariant, id: number, o: { state: '0' | '1'; name?: string; page: number }): Promise<Paged<UpgradeVehicle>> {
  const p = toPaged<Row>(await cms(`${up(v)}_getPermitVehicles`, { id, isAssign: o.state, devIdno: o.name || undefined, name: o.name || undefined, page: o.page, rp: OPS_PAGE }))
  return { total: p.total, rows: p.rows.map((r) => ({ id: str(r.id), plate: str(r.nm), version: str(r.vsr), status: str(r.taskStatus) })) }
}
export const saveUpgradePermit = (v: UpgradeVariant, id: number, state: '0' | '1', ids: string[]) =>
  cmsWrite(`${up(v)}_saveUpgradePermit`, { id, isPermit: state }, { permits: ids.join(',') })

// ---- Reglas de cumplimiento (una sola fila de configuración) ----
export interface ComplianceKind {
  load: string
  save: string
  /** Campo con el número de revisiones/mensajes. */
  count: 'count' | 'checkNumber' | 'infoNumber'
  times: 'time' | 'checkTimeParam' | 'infoTimeParam'
}
export const INSPECT: ComplianceKind = { load: 'StandardVehicleRuleAction_loadRule', save: 'StandardVehicleRuleAction_mergeRule', count: 'count', times: 'time' }
export const CHECK_POST: ComplianceKind = { load: 'StandardVehicleRuleAction_loadUserInspectRule', save: 'StandardVehicleRuleAction_mergeUserInspectRule', count: 'checkNumber', times: 'checkTimeParam' }
export const MESSAGES: ComplianceKind = { load: 'StandardVehicleRuleAction_loadUserInfoRule', save: 'StandardVehicleRuleAction_mergeUserInfoRule', count: 'infoNumber', times: 'infoTimeParam' }

export async function loadCompliance(k: ComplianceKind): Promise<Row | null> {
  const r = await cms<{ rule?: Row[] | Row }>(k.load)
  const rule = Array.isArray(r.rule) ? r.rule[0] : r.rule
  return rule ?? null
}
export const saveCompliance = (k: ComplianceKind, data: Row) => cmsWrite(k.save, undefined, data)

// ---- Visor de foto (showPic) ----
export const geocode = async (lat: number, lon: number): Promise<string> => {
  const latlng = `${lat},${lon}`
  const r = await cmsWrite<{ mapLocation?: Record<string, string> }>('StandardLoginAction_analysisLocation', undefined, { latlng })
  return r.mapLocation?.[latlng] || latlng
}
export const saveMediaRemark = (data: Row) => cmsWrite('StandardReportMediaAction_updateMediaRemark', undefined, data)

// ---- Plan de verificación / mensaje manual (check_post_plan_status) ----
export interface PlanData {
  question: string
  answer: string
  companies: string
}
/** La forma de la respuesta de `getCheckPostPlanStatus` no está en el espejo: se leen `question`, `answer` y `checkCompanyIdStr` y se confirma con datos vivos. */
export async function loadPlan(): Promise<PlanData> {
  const r = await rest<Row & { info?: Row; data?: Row }>('check_post_plan_status/getCheckPostPlanStatus')
  const d = (r.info ?? r.data ?? r) as Row
  return { question: str(d.question), answer: str(d.answer), companies: str(d.checkCompanyIdStr) }
}
export const savePlan = (kind: 'checkPost' | 'messages', v: PlanData) =>
  restForm(kind === 'checkPost' ? '/check_post_plan_status/merge' : '/check_post_plan_status/mergeInfo', {
    question: v.question,
    ...(kind === 'checkPost' ? { answer: v.answer } : {}),
    checkCompanyIdStr: v.companies,
    selCompanyId: v.companies,
  })
