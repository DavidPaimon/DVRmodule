import { compareVehicles } from '../data/filters'
import type { MonitorVehicle, Team } from '../types'

export type TreeRow =
  | { kind: 'team'; key: string; team: Team; depth: number; expanded: boolean; online: number; total: number; vehicleIds: number[] }
  | { kind: 'vehicle'; key: string; vehicle: MonitorVehicle; depth: number }

interface Built {
  rows: TreeRow[]
  online: number
  total: number
  ids: number[]
}

/**
 * Aplana empresa → grupo → vehículo para la lista virtualizada.
 * `forceOpen` (búsqueda o filtros activos) abre todo y oculta equipos sin coincidencias.
 */
export function buildTreeRows(teams: Team[], vehicles: MonitorVehicle[], expanded: ReadonlySet<number>, forceOpen: boolean): TreeRow[] {
  const known = new Set(teams.map((t) => t.id))
  const children = new Map<number | null, Team[]>()
  for (const t of teams) {
    const parent = t.parentId !== null && known.has(t.parentId) ? t.parentId : null
    children.set(parent, [...(children.get(parent) ?? []), t])
  }
  const byTeam = new Map<number, MonitorVehicle[]>()
  for (const v of vehicles) byTeam.set(v.teamId, [...(byTeam.get(v.teamId) ?? []), v])

  const visit = (team: Team, depth: number, seen: Set<number>): Built => {
    const empty: Built = { rows: [], online: 0, total: 0, ids: [] }
    if (seen.has(team.id)) return empty
    const path = new Set(seen).add(team.id)
    const subs = [...(children.get(team.id) ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })).map((c) => visit(c, depth + 1, path))
    const own = [...(byTeam.get(team.id) ?? [])].sort(compareVehicles)
    const total = own.length + subs.reduce((a, s) => a + s.total, 0)
    const online = own.filter((v) => v.live.online).length + subs.reduce((a, s) => a + s.online, 0)
    if (total === 0 && forceOpen) return empty
    const ids = [...own.map((v) => v.id), ...subs.flatMap((s) => s.ids)]
    const open = forceOpen || expanded.has(team.id)
    const rows: TreeRow[] = [{ kind: 'team', key: `t${team.id}`, team, depth, expanded: open, online, total, vehicleIds: ids }]
    if (open) {
      for (const s of subs) rows.push(...s.rows)
      for (const v of own) rows.push({ kind: 'vehicle', key: `v${v.id}`, vehicle: v, depth: depth + 1 })
    }
    return { rows, online, total, ids }
  }

  const roots = [...(children.get(null) ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }))
  return roots.flatMap((r) => visit(r, 0, new Set()).rows)
}
