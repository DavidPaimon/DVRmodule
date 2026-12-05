import { useQuery } from '@tanstack/react-query'
import { cmsRead } from './transport'
import type { Option, Row } from './types'

export interface Dept {
  /** Clave del árbol del CMS: `empresa` o `empresa-departamento`. */
  key: string
  companyId: string
  /** Vacío en las empresas (raíz). */
  departmentId: string
  name: string
  /** Texto con la ruta: «Empresa › Padre › Departamento». */
  label: string
  level: 1 | 2
  count: number
}

interface DepResp {
  comInfos?: Array<{ id: string | number; name?: string; parentId?: string | number; count?: number }>
  depInfos?: Array<{ id: string | number; companyId: string | number; name?: string; parentId?: string | number; count?: number }>
}

/** Empresas y departamentos (`StandardDepAction_loadDepartmentsCount`), en orden de árbol. */
export function flattenDepartments(r: DepResp): Dept[] {
  const out: Dept[] = []
  const deps = r.depInfos ?? []
  for (const c of r.comInfos ?? []) {
    const companyId = String(c.id)
    const company = String(c.name ?? companyId)
    out.push({ key: companyId, companyId, departmentId: '', name: company, label: company, level: 1, count: Number(c.count ?? 0) })
    const mine = deps.filter((d) => String(d.companyId) === companyId)
    const byId = new Map(mine.map((d) => [String(d.id), d]))
    const walk = (parent: string, trail: string[]) => {
      for (const d of mine.filter((x) => String(x.parentId ?? 0) === parent)) {
        const path = [...trail, String(d.name ?? d.id)]
        out.push({ key: `${companyId}-${d.id}`, companyId, departmentId: String(d.id), name: String(d.name ?? d.id), label: [company, ...path].join(' › '), level: 2, count: Number(d.count ?? 0) })
        walk(String(d.id), path)
      }
    }
    walk('0', [])
    // Departamentos cuyo padre no llegó (datos incompletos): se muestran igualmente bajo la empresa.
    for (const d of mine) if (!out.some((o) => o.key === `${companyId}-${d.id}`) && byId.has(String(d.id))) out.push({ key: `${companyId}-${d.id}`, companyId, departmentId: String(d.id), name: String(d.name ?? d.id), label: `${company} › ${d.name ?? d.id}`, level: 2, count: Number(d.count ?? 0) })
  }
  return out
}

export async function loadDepartments(): Promise<Dept[]> {
  return flattenDepartments(await cmsRead<DepResp & Row>('StandardDepAction_loadDepartmentsCount'))
}

export function useDepartments() {
  return useQuery({ queryKey: ['gestion', 'departments'], queryFn: loadDepartments, staleTime: 60_000 })
}

export const departmentOptions = (list: Dept[]): Option[] => list.map((d) => ({ value: d.key, label: d.label }))
