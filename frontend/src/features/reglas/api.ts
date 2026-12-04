import { ApiError } from '../../shared/api/ApiError'
import { cms } from '../../shared/api/cms'
import { parseAllowed } from './ruleTypes'
import type { RulePayload, RuleRow } from './serialize'

export interface Page<T> {
  rows: T[]
  total: number
}

interface RawPage<T> {
  infos?: T[]
  pagination?: { totalRecords?: number }
}

const toPage = <T>(r: RawPage<T>): Page<T> => ({ rows: r.infos ?? [], total: r.pagination?.totalRecords ?? r.infos?.length ?? 0 })

/** Error de validación propio: su mensaje ya está pensado para la persona usuaria. */
export class UserError extends Error {}

export function errorText(e: unknown, fallback = 'No se pudo completar la operación.'): string {
  if (e instanceof UserError) return e.message
  if (e instanceof ApiError) return e.isNetwork ? 'No hay conexión con el servidor. Reintenta en unos segundos.' : e.message || fallback
  return fallback
}

// ---- Reglas ----
export async function ruleConfig(): Promise<Set<number> | null> {
  const r = await cms<{ info?: { dataValue?: string | number } }>('StandardVehicleRuleAction_getRuleCustomizeConfig', { type: 1 })
  return parseAllowed(r.info?.dataValue)
}

export async function listRules(ruleType: string, o: { name?: string; page?: number; rp?: number } = {}): Promise<Page<RuleRow>> {
  const r = await cms<RawPage<RuleRow>>('StandardVehicleRuleAction_loadVehicleRules', {
    type: 1,
    ruleType,
    page: o.page ?? 1,
    rp: o.rp ?? 200,
    name: o.name || undefined,
  })
  return toPage(r)
}

export async function findRule(id: string | number): Promise<RuleRow> {
  const r = await cms<{ rule?: RuleRow }>('StandardVehicleRuleAction_findVehicleRule', { id })
  if (!r.rule) throw new ApiError(404, 'not_found', 'La regla ya no existe.')
  return r.rule
}

export async function saveRule(payload: RulePayload): Promise<string> {
  const r = await cms<{ id?: number | string; rule?: { id?: number | string }; info?: { id?: number | string } }>(
    'StandardVehicleRuleAction_mergeVehicleRule',
    undefined,
    { body: payload },
  )
  const id = r.id ?? r.rule?.id ?? r.info?.id ?? payload.id
  return id === undefined ? '' : String(id)
}

export const deleteRule = (id: string | number) => cms<unknown>('StandardVehicleRuleAction_delVehicleRule', { id })

// ---- Vehículos y empresas ----
export interface VehicleLite {
  /** Identificador del vehículo en el CMS (placa/ID). */
  id: string
  name: string
  companyId?: number
}
export interface CompanyLite {
  id: number
  name: string
  parentId?: number
}

export async function listVehicles(): Promise<{ vehicles: VehicleLite[]; companies: CompanyLite[] }> {
  const r = await cms<{
    vehicles?: Array<{ id: string; nm?: string; pid?: number }>
    companys?: Array<{ id: number; nm: string; pId?: number }>
  }>('StandardApiAction_queryUserVehicle')
  return {
    vehicles: (r.vehicles ?? []).map((v) => ({ id: String(v.id), name: v.nm || String(v.id), companyId: v.pid })),
    companies: (r.companys ?? []).map((c) => ({ id: c.id, name: c.nm, parentId: c.pId })),
  }
}

export interface AssignRow {
  id: string
  plate: string
  assigned: boolean
}
interface RawAssign {
  id?: number | string
  vehiIDNO?: string
  vehiIdno?: string
  name?: string
  plate?: string
  assigned?: number | boolean | string
  state?: number | string
  isAssign?: number | boolean | string
}
const flag = (v: unknown) => v === true || v === 1 || v === '1'

export async function listAssignVehicles(
  ruleId: string | number,
  ruleType: string,
  o: { state: '0' | '1'; name?: string; page: number; rp: number },
): Promise<Page<AssignRow>> {
  const r = await cms<RawPage<RawAssign>>('StandardVehicleRuleAction_getAssignVehicles', {
    id: ruleId,
    ruleType,
    state: o.state,
    name: o.name || undefined,
    page: o.page,
    rp: o.rp,
  })
  const p = toPage(r)
  return {
    total: p.total,
    rows: p.rows.map((x) => {
      const plate = x.vehiIDNO ?? x.vehiIdno ?? x.plate ?? x.name ?? String(x.id ?? '')
      return { id: String(x.id ?? plate), plate, assigned: flag(x.assigned ?? x.state ?? x.isAssign ?? o.state) }
    }),
  }
}

export const assignRuleToVehicles = (ruleId: string | number, ruleType: string, ids: string[], assign: boolean) =>
  cms<unknown>('StandardVehicleRuleAction_saveRulePermitNew', undefined, {
    body: { id: ruleId, ruleType, isAssign: assign ? 1 : 0, ids: ids.join(',') },
  })

export const assignRuleToCompanies = (ruleId: string | number, ruleTypeId: number, companyIds: number[], assign: boolean) =>
  cms<unknown>('StandardVehicleRuleAction_saveCompanyRulePermitNew', undefined, {
    body: { id: ruleId, ruleType: ruleTypeId, isAssign: assign ? 1 : 0, cid: companyIds.join(',') },
  })

export async function listCompanies(): Promise<CompanyLite[]> {
  const r = await cms<{ companys?: Array<{ id: number; name?: string; nm?: string; parentId?: number }> }>('StandardLoginAction_loadCompanyList')
  return (r.companys ?? []).map((c) => ({ id: c.id, name: c.name ?? c.nm ?? String(c.id), parentId: c.parentId }))
}

// ---- Asignación por vehículo ----
export interface VehicleRuleOption {
  id: number
  name: string
  type: number
}
export async function rulesByVehicle(vehiIdno: string): Promise<{ all: VehicleRuleOption[]; mine: Set<number> }> {
  const r = await cms<{ ruleList?: VehicleRuleOption[]; myRuleList?: Array<{ id: number } | number> }>(
    'StandardVehicleRuleAction_loadRulesByVehicle',
    { vehiIdno },
  )
  return {
    all: r.ruleList ?? [],
    mine: new Set((r.myRuleList ?? []).map((x) => (typeof x === 'number' ? x : x.id))),
  }
}

export const saveVehiclePermits = (vehiIdno: string, ruleIds: number[]) =>
  cms<unknown>('StandardVehicleRuleAction_saveVehicleRulePermit', undefined, { body: { vehiIdno, permits: ruleIds.join(',') } })

export interface Assignment {
  id: number
  vehicle?: { vehiIDNO?: string }
  rule?: { name?: string; type?: number }
}
export async function listAssignments(o: { nameLike?: string; page?: number; rp?: number } = {}): Promise<Page<Assignment>> {
  return toPage(
    await cms<RawPage<Assignment>>('StandardVehicleRuleAction_loadCustomizeVehicleRules', {
      page: o.page ?? 1,
      rp: o.rp ?? 200,
      nameLike: o.nameLike || undefined,
    }),
  )
}
export const deleteAssignments = (ids: number[]) => cms<unknown>('StandardVehicleRuleAction_delCustomizeVehicleRules', { id: ids.join(',') })

// ---- Tareas de actualización automática ----
export interface UpgradeRow {
  id: number
  nm?: string
  vsr?: string
  vid?: string
}
export async function listUpgrades(name?: string): Promise<Page<UpgradeRow>> {
  return toPage(await cms<RawPage<UpgradeRow>>('StandardUpgradeAction_loadUpgrades', { page: 1, rp: 200, name: name || undefined }))
}
export async function findUpgrade(id: number): Promise<Record<string, string | number>> {
  const r = await cms<{ info?: Record<string, string | number>; upgrade?: Record<string, string | number> }>('StandardUpgradeAction_findUpgrade', { id })
  const row = r.info ?? r.upgrade
  if (!row) throw new ApiError(404, 'not_found', 'La tarea ya no existe.')
  return row
}
export const saveUpgrade = (data: Record<string, string | number>) =>
  cms<unknown>('StandardUpgradeAction_mergeUpgrade', undefined, {
    body: Object.fromEntries(Object.entries(data).map(([k, v]) => [`data.${k}`, v])),
  })
export const deleteUpgrade = (id: number) => cms<unknown>('StandardUpgradeAction_deleteUpgrade', { id })
