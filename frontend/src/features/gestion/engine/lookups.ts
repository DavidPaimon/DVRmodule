import { useQuery } from '@tanstack/react-query'
import { departmentOptions, loadDepartments } from './departments'
import { cmsRead, fetchList } from './transport'
import type { Option, OptionsSource, Row } from './types'

interface CompanyResp {
  companys?: Array<{ id: string | number; name: string; level?: number; parentId?: number }>
}

async function loadCompanies(): Promise<Option[]> {
  const r = await cmsRead<CompanyResp>('StandardLoginAction_loadCompanyList', { team: 1 })
  const list = r.companys ?? []
  const byId = new Map(list.map((c) => [String(c.id), c]))
  return list.map((c) => {
    const parent = c.parentId ? byId.get(String(c.parentId)) : undefined
    return { value: String(c.id), label: parent ? `${parent.name} › ${c.name}` : c.name }
  })
}

async function loadRoles(): Promise<Option[]> {
  const r = await fetchList({ action: 'StandardRoleAction_loadRoles', query: { type: '1' }, page: 1, rp: 200, params: {} })
  return r.rows.map((row: Row) => ({ value: String(row.id), label: String(row.name ?? row.id) }))
}

const loaders: Record<OptionsSource, () => Promise<Option[]>> = {
  companies: loadCompanies,
  roles: loadRoles,
  departments: async () => departmentOptions(await loadDepartments()),
  regions: async () => {
    const r = await fetchList({ action: 'StandardRegionAction_loadRegions', query: { type: '1' }, page: 1, rp: 200, params: {} })
    return r.rows.map((row: Row) => ({ value: String(row.id), label: String(row.name ?? row.id) }))
  },
}

/** Opciones dinámicas cacheadas (empresas, roles). */
export function useOptions(source: OptionsSource | undefined) {
  return useQuery({
    queryKey: ['gestion', 'options', source],
    queryFn: () => loaders[source as OptionsSource](),
    enabled: Boolean(source),
    staleTime: 5 * 60_000,
  })
}
