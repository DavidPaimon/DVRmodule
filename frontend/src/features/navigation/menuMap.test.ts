import { describe, expect, it } from 'vitest'
import type { MenuNode } from '../../shared/api/types'
import menu from './__fixtures__/menu.json'
import { LABEL_ES, labelOf } from './labels'
import { buildSections, findLeaf, ROOT_SECTION, SECTION_ORDER } from './menuMap'
import { searchLeaves } from './search'

const tree = menu as MenuNode[]

function walk(nodes: MenuNode[], fn: (n: MenuNode, isLeaf: boolean) => void) {
  for (const n of nodes) {
    const kids = n.subPrivi ?? []
    fn(n, kids.length === 0)
    walk(kids, fn)
  }
}

describe('mapeo del menú de CMSV6', () => {
  const sections = buildSections(tree, [])

  it('el fixture refleja el menú real (14 raíces, 296 hojas)', () => {
    let leaves = 0
    walk(tree, (_n, leaf) => leaf && leaves++)
    expect(tree).toHaveLength(14)
    expect(leaves).toBe(296)
  })

  it('cada nodo raíz tiene sección asignada explícitamente', () => {
    const missing = tree.filter((r) => !(r.name in ROOT_SECTION)).map((r) => r.name)
    expect(missing).toEqual([])
    for (const id of Object.values(ROOT_SECTION)) expect(SECTION_ORDER).toContain(id)
  })

  it('ninguna hoja queda huérfana y todas son alcanzables por /s/:seccion/:name', () => {
    const orphans: string[] = []
    walk(tree, (n, leaf) => {
      if (!leaf) return
      const found = sections.flatMap((s) => s.leaves).filter((l) => l.name === n.name)
      const ok = found.length === 1 && findLeaf(sections, found[0]!.section, n.name) === found[0]
      if (!ok) orphans.push(n.name)
    })
    expect(orphans).toEqual([])
    expect(sections.flatMap((s) => s.leaves)).toHaveLength(296)
  })

  it('las rutas de las hojas son únicas', () => {
    const tos = sections.flatMap((s) => s.leaves.map((l) => l.to))
    expect(new Set(tos).size).toBe(tos.length)
  })

  it('las etiquetas nunca están vacías ni en chino/inglés evidente', () => {
    const english = /\b(report|management|statistics|query|records?|the|and|of|alarms?|summary|detail|information|analysis|rpt|ret|enterprise|passenger|shift|check|photos|common|custom)\b/i
    const bad: string[] = []
    walk(tree, (n) => {
      const l = labelOf(n)
      if (!l.trim() || /[㐀-鿿]/.test(l) || english.test(l)) bad.push(`${n.name} → ${l}`)
    })
    expect(bad).toEqual([])
  })

  it('el diccionario no tiene claves que no existan en el menú', () => {
    const names = new Set<string>()
    walk(tree, (n) => names.add(n.name))
    expect(Object.keys(LABEL_ES).filter((k) => !names.has(k))).toEqual([])
  })

  it('usa la etiqueta del servidor cuando ya está en español', () => {
    expect(labelOf({ name: 'AllCompanyInfo', lang: 'Empresa' })).toBe('Empresa')
  })

  it('con menú vacío no hay secciones', () => {
    expect(buildSections([], [])).toEqual([])
  })

  it('oculta lo que los privilegios no permiten y los grupos que quedan vacíos', () => {
    const only = buildSections(tree, [24])
    expect(only.map((s) => s.id)).toEqual(['inicio'])
    expect(only[0]?.leaves.map((l) => l.name)).toEqual(['safeDashboard'])
  })

  it('un nodo desconocido cae en «otros» en lugar de perderse', () => {
    const s = buildSections([{ name: 'nuevaFuncion', lang: 'Nueva función', url: 'x.html' }], [])
    expect(s[0]?.id).toBe('otros')
    expect(s[0]?.leaves).toHaveLength(1)
  })

  it('acepta listSubPrivi como hijos', () => {
    const s = buildSections([{ name: 'guize', listSubPrivi: [{ name: 'a', lang: 'Regla A' }] }], [])
    expect(s[0]?.leaves.map((l) => l.label)).toEqual(['Regla A'])
  })
})

describe('buscador de funciones', () => {
  const sections = buildSections(tree, [])

  it('filtra sin distinguir acentos ni mayúsculas', () => {
    const r = searchLeaves(sections, 'KILOMETRAJE')
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((l) => /kilometraje/i.test([l.label, ...l.path].join(' ')))).toBe(true)
    expect(searchLeaves(sections, 'reproduccion').map((l) => l.name)).toContain('playback')
  })

  it('exige todos los términos y devuelve vacío sin consulta', () => {
    expect(searchLeaves(sections, '')).toEqual([])
    expect(searchLeaves(sections, 'zzzzqq')).toEqual([])
    expect(searchLeaves(sections, 'combustible detalle').map((l) => l.name)).toContain('oilTrack-detail')
  })
})
