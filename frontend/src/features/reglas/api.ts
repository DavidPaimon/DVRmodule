import { ApiError } from '../../shared/api/ApiError'
import { cms } from '../../shared/api/cms'
import { parseAllowed } from './ruleTypes'
import type { RulePayload, RuleRow } from './serialize'
import { cmsWrite } from './transport'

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

export const RULES_PAGE = 20

export async function listRules(ruleType: string, o: { name?: string; page?: number; rp?: number } = {}): Promise<Page<RuleRow>> {
  const r = await cms<RawPage<RuleRow>>('StandardVehicleRuleAction_loadVehicleRules', {
    type: 1,
    ruleType,
    page: o.page ?? 1,
    rp: o.rp ?? RULES_PAGE,
    name: o.name || undefined,
  })
  return toPage(r)
}

export async function findRule(id: string | number): Promise<RuleRow> {
  const r = await cms<{ rule?: RuleRow }>('StandardVehicleRuleAction_findVehicleRule', { id })
  if (!r.rule) throw new ApiError(404, 'not_found', 'La regla ya no existe.')
  return r.rule
}

/** Guarda la regla (jsonPost). Devuelve su id; si la respuesta no lo trae (el cliente web tampoco lo usa) la busca por nombre. */
export async function saveRule(payload: RulePayload, ruleTypeKey: string): Promise<string> {
  const r = await cmsWrite<{ id?: number | string; rule?: { id?: number | string }; info?: { id?: number | string } }>('StandardVehicleRuleAction_mergeVehicleRule', undefined, payload)
  const id = r?.id ?? r?.rule?.id ?? r?.info?.id ?? payload.id
  if (id !== undefined) return String(id)
  const found = await listRules(ruleTypeKey, { name: String(payload.name), rp: 50 })
  const same = found.rows.filter((x) => x.name === payload.name).sort((a, b) => Number(b.id) - Number(a.id))
  return same[0]?.id !== undefined ? String(same[0].id) : ''
}

export const deleteRule = (id: string | number) => cms<unknown>('StandardVehicleRuleAction_delVehicleRule', { id })
export const deleteRules = (ids: Array<string | number>) => cms<unknown>('StandardVehicleRuleAction_batchDelVehicleRule', { ids: ids.join(',') })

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
}
interface RawAssign {
  id?: number | string
  vehiIDNO?: string
  nm?: string
}

/** Vehículos asignables a una regla (SelectInfo `assignRule`): `isAssign` 0 = sin asignar, 1 = asignados. */
export async function listAssignVehicles(
  ruleId: string | number,
  ruleType: string,
  o: { state: '0' | '1'; name?: string; page: number; rp: number },
): Promise<Page<AssignRow>> {
  const r = await cms<RawPage<RawAssign>>('StandardVehicleRuleAction_getAssignVehicles', {
    id: ruleId,
    ruleType,
    isAssign: o.state,
    devIdno: o.name || undefined,
    page: o.page,
    rp: o.rp,
  })
  const p = toPage(r)
  return { total: p.total, rows: p.rows.map((x) => ({ id: String(x.id ?? x.vehiIDNO ?? ''), plate: x.vehiIDNO ?? x.nm ?? String(x.id ?? '') })) }
}

/**
 * El CMS recibe en `isAssign` el estado de la lista desde la que se actúa: 0 (sin asignar) asigna, 1 (asignados) quita.
 * Los ids van como `permits` dentro de `json=`.
 */
export const assignRuleToVehicles = (ruleId: string | number, ids: string[], assign: boolean) =>
  cmsWrite('StandardVehicleRuleAction_saveRulePermitNew', { id: ruleId, isAssign: assign ? 0 : 1 }, { permits: ids.join(',') })

export const assignRuleToCompanies = (ruleId: string | number, ruleTypeId: number, companyIds: number[], assign: boolean) =>
  cmsWrite('StandardVehicleRuleAction_saveCompanyRulePermitNew', { id: ruleId, isAssign: assign ? 0 : 1, ruleType: ruleTypeId, cid: companyIds.join(',') }, { permits: companyIds.join(',') })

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
  const r = await cms<{ ruleList?: VehicleRuleOption[]; myRuleList?: Array<{ id: number } | number> }>('StandardVehicleRuleAction_loadRulesByVehicle', { vehiIdno })
  return {
    all: r.ruleList ?? [],
    mine: new Set((r.myRuleList ?? []).map((x) => (typeof x === 'number' ? x : x.id))),
  }
}

export const saveVehiclePermits = (vehiIdno: string, ruleIds: number[]) =>
  cmsWrite('StandardVehicleRuleAction_saveVehicleRulePermit', { vehiIdno }, { permits: ruleIds.join(',') })

export interface Assignment {
  id: number
  vehicle?: { vehiIDNO?: string }
  rule?: { name?: string; type?: number }
}
export async function listAssignments(o: { nameLike?: string; page?: number; rp?: number } = {}): Promise<Page<Assignment>> {
  return toPage(
    await cms<RawPage<Assignment>>('StandardVehicleRuleAction_loadCustomizeVehicleRules', {
      page: o.page ?? 1,
      rp: o.rp ?? RULES_PAGE,
      nameLike: o.nameLike || undefined,
    }),
  )
}
export const deleteAssignments = (ids: number[]) => cms<unknown>('StandardVehicleRuleAction_delCustomizeVehicleRules', { id: ids.join(',') })
