import type { MenuNode } from '../../shared/api/types'
import { labelOf } from './labels'

export type SectionId =
  | 'inicio'
  | 'monitoreo'
  | 'reproduccion'
  | 'seguridad'
  | 'reportes'
  | 'gestion'
  | 'reglas'
  | 'sistema'
  | 'otros'

export const SECTION_META: Record<SectionId, { label: string; short: string }> = {
  inicio: { label: 'Inicio', short: 'Inicio' },
  monitoreo: { label: 'Monitoreo', short: 'Monitoreo' },
  reproduccion: { label: 'Reproducción', short: 'Videos' },
  seguridad: { label: 'Seguridad activa', short: 'Seguridad' },
  reportes: { label: 'Reportes', short: 'Reportes' },
  gestion: { label: 'Gestión', short: 'Gestión' },
  reglas: { label: 'Reglas', short: 'Reglas' },
  sistema: { label: 'Sistema', short: 'Sistema' },
  otros: { label: 'Otros módulos', short: 'Otros' },
}

export const SECTION_ORDER: SectionId[] = [
  'inicio',
  'monitoreo',
  'reproduccion',
  'seguridad',
  'reportes',
  'gestion',
  'reglas',
  'sistema',
  'otros',
]

/** Sección nueva de cada nodo raíz de CMSV6, por `name`. Lo desconocido cae en «otros». */
export const ROOT_SECTION: Record<string, SectionId> = {
  safeDashboard: 'inicio',
  weizhi: 'monitoreo',
  group_monitor: 'monitoreo',
  safety_monitor: 'monitoreo',
  multi_track: 'monitoreo',
  playback: 'reproduccion',
  safety: 'seguridad',
  tongji: 'reportes',
  yunying: 'gestion',
  guize: 'reglas',
  server: 'sistema',
  waybill: 'otros',
  dirtTruck: 'otros',
  wisdomCar: 'otros',
}

export interface MenuLeaf {
  name: string
  label: string
  url?: string
  section: SectionId
  /** Etiquetas de los grupos que contienen la función, de fuera hacia dentro. */
  path: string[]
  to: string
}

export interface MenuGroup {
  /** Vacío = funciones sueltas sin encabezado. */
  label: string
  items: MenuLeaf[]
}

export interface Section {
  id: SectionId
  label: string
  short: string
  groups: MenuGroup[]
  leaves: MenuLeaf[]
}

export const leafPath = (section: SectionId, name: string) => `/s/${section}/${encodeURIComponent(name)}`
export const sectionPath = (section: SectionId) => (section === 'inicio' ? '/' : `/s/${section}`)

const childrenOf = (n: MenuNode): MenuNode[] => n.subPrivi ?? n.listSubPrivi ?? []

/** Quita lo que el usuario no puede ver. Sin privilegios informados, manda el menú del servidor. */
function prune(nodes: MenuNode[], privileges: Set<number>): MenuNode[] {
  const out: MenuNode[] = []
  for (const n of nodes) {
    if (n.privi != null && privileges.size > 0 && !privileges.has(n.privi)) continue
    const kids = childrenOf(n)
    if (kids.length === 0) {
      out.push(n)
      continue
    }
    const pruned = prune(kids, privileges)
    if (pruned.length > 0) out.push({ ...n, subPrivi: pruned, listSubPrivi: undefined })
  }
  return out
}

function collectLeaves(node: MenuNode, section: SectionId, path: string[], acc: MenuLeaf[]): void {
  const kids = childrenOf(node)
  if (kids.length === 0) {
    acc.push({ name: node.name, label: labelOf(node), url: node.url, section, path, to: leafPath(section, node.name) })
    return
  }
  const next = [...path, labelOf(node)]
  for (const k of kids) collectLeaves(k, section, next, acc)
}

export function buildSections(menu: MenuNode[], privileges: number[]): Section[] {
  const visible = prune(menu, new Set(privileges))
  const bySection = new Map<SectionId, MenuGroup[]>()

  for (const root of visible) {
    const id = ROOT_SECTION[root.name] ?? 'otros'
    const groups = bySection.get(id) ?? []
    const kids = childrenOf(root)
    if (kids.length === 0) {
      let loose = groups.find((g) => g.label === '')
      if (!loose) groups.push((loose = { label: '', items: [] }))
      collectLeaves(root, id, [], loose.items)
    } else {
      // El nodo raíz con hijos aporta su etiqueta solo si la sección mezcla varios raíces.
      const base = id === 'otros' ? [labelOf(root)] : []
      let loose: MenuGroup | undefined
      for (const k of kids) {
        if (childrenOf(k).length === 0) {
          if (!loose) groups.push((loose = { label: id === 'otros' ? labelOf(root) : '', items: [] }))
          collectLeaves(k, id, base, loose.items)
        } else {
          const items: MenuLeaf[] = []
          collectLeaves(k, id, base, items)
          groups.push({ label: id === 'otros' ? `${labelOf(root)}: ${labelOf(k)}` : labelOf(k), items })
        }
      }
    }
    bySection.set(id, groups)
  }

  return SECTION_ORDER.filter((id) => bySection.has(id)).map((id) => {
    const groups = bySection.get(id) ?? []
    return { id, label: SECTION_META[id].label, short: SECTION_META[id].short, groups, leaves: groups.flatMap((g) => g.items) }
  })
}

export function findLeaf(sections: Section[], sectionId: string, name: string): MenuLeaf | undefined {
  return sections.find((s) => s.id === sectionId)?.leaves.find((l) => l.name === name)
}
