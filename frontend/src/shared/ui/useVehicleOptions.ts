import { useQuery } from '@tanstack/react-query'
import { cms } from '../api/cms'

export interface CompanyOption {
  id: string
  name: string
  parentId: string
}

export interface VehicleOption {
  /** Identificador numérico del vehículo en el CMS (el que esperan los reportes). */
  id: number
  plate: string
  companyId: string
  companyName: string
}

export interface VehicleOptions {
  companies: CompanyOption[]
  vehicles: VehicleOption[]
}

interface RawCompanies {
  companys?: Array<{ id: string | number; name: string; parentId?: string | number }>
}
interface RawVehicles {
  vehicles?: Array<{ id: number; nm: string; pid: string | number; pnm?: string }>
}

async function load(): Promise<VehicleOptions> {
  const [c, v] = await Promise.all([
    cms<RawCompanies>('StandardLoginAction_loadCompanyList', { team: 1 }),
    cms<RawVehicles>('StandardLoginAction_getUserVehicleExForIndex', { toMap: 2 }),
  ])
  const companies = (c.companys ?? []).map((x) => ({ id: String(x.id), name: x.name, parentId: String(x.parentId ?? 0) }))
  const vehicles = (v.vehicles ?? []).map((x) => ({ id: x.id, plate: x.nm, companyId: String(x.pid), companyName: x.pnm ?? '' }))
  vehicles.sort((a, b) => a.plate.localeCompare(b.plate, 'es', { numeric: true }))
  return { companies, vehicles }
}

/** Empresas, grupos y vehículos visibles para la cuenta (una sola carga, en caché). */
export function useVehicleOptions() {
  return useQuery({ queryKey: ['vehicle-options'], queryFn: load, staleTime: 5 * 60_000 })
}
