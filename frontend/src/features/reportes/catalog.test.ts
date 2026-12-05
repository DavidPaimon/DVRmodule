import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from './registry'
import { MENU_REPORT_COUNT, REPORTS, reportByName } from './catalog'
import { altDates } from './params'

const ACTION_RE = /^[A-Za-z0-9]+(?:Action|Acction|SuBiao)_[A-Za-z0-9_]+$/
const REST_RE = /^[A-Za-z][A-Za-z0-9_]*(\/[A-Za-z0-9_]+)*\/[A-Za-z0-9_]+(\.action)?$/
const restPrefixes = new Set(
  readFileSync(resolve(__dirname, '../../../../backend/app/core/allowed_rest_prefixes.txt'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean),
)
const repo = resolve(__dirname, '../../../..')
const menuDoc = readFileSync(resolve(repo, 'docs/analisis/00-menu-servidor.txt'), 'utf8')
const allowed = new Set(
  readFileSync(resolve(repo, 'backend/app/core/allowed_actions.txt'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean),
)

/** Hojas del menú de CMSV6 que son reportes (raíces tongji, safety, dirtTruck, wisdomCar con página de reportes). */
function menuReportLeaves(): string[] {
  const entries = menuDoc
    .split('\n')
    .map((l) => /^(\s*)- (\S+) \| ([^|]*)\| ([^|]*)\| privi=(.*)$/.exec(l))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ depth: m[1]!.length / 2, name: m[2]!, url: m[4]!.trim() }))
  const dirs = ['StatisticalReports/', 'safeStatisticalReports/', 'wisdomCarManagement/', 'DirtTruckManagement/', 'SupervisionReportChengWei/']
  const roots = new Set(['tongji', 'safety', 'dirtTruck', 'wisdomCar'])
  const out: string[] = []
  let root = ''
  entries.forEach((e, i) => {
    if (e.depth === 0) root = e.name
    const leaf = i + 1 >= entries.length || entries[i + 1]!.depth <= e.depth
    if (leaf && roots.has(root) && e.url && dirs.some((d) => e.url.startsWith(d))) out.push(e.name)
  })
  return out
}

describe('catálogo de reportes', () => {
  it('cubre todas las hojas de reportes del menú del servidor', () => {
    const leaves = menuReportLeaves()
    expect(leaves.length).toBe(MENU_REPORT_COUNT)
    expect(REPORTS.map((r) => r.name).sort()).toEqual([...leaves].sort())
  })

  it('cada reporte cumple el esquema', () => {
    const names = new Set<string>()
    for (const r of REPORTS) {
      expect(names.has(r.name), `duplicado ${r.name}`).toBe(false)
      names.add(r.name)
      expect(r.label.trim().length, r.name).toBeGreaterThan(1)
      expect(['report', 'pending']).toContain(r.kind)
      expect(Array.isArray(r.group)).toBe(true)
      expect(r.views.length, `${r.name} sin vistas`).toBeGreaterThan(0)
      for (const v of r.views) {
        expect(['vehicle', 'company', 'driver', 'user', 'device']).toContain(v.select)
        expect(['date', 'datetime', 'month', 'none']).toContain(v.dates)
        expect(v.selectKey.length).toBeGreaterThan(0)
        if (v.maxDays !== null) expect(v.maxDays).toBeGreaterThan(0)
        for (const c of v.columns) {
          expect(c.key, r.name).toMatch(/^\w+$/)
          expect(c.label.trim().length, `${r.name}.${c.key}`).toBeGreaterThan(0)
        }
        expect(new Set(v.columns.map((c) => c.key)).size, `${r.name} columnas repetidas`).toBe(v.columns.length)
        if (r.kind === 'report') {
          // Solo se invocan acciones que la pasarela acepta y tiene en su lista permitida.
          const hit = r.views.some((x) => x.endpoint || (x.rest && !x.restBlocked))
          expect(hit, r.name).toBe(true)
        }
        if (v.rest && !v.restBlocked) {
          expect(v.rest, r.name).toMatch(REST_RE)
          expect(restPrefixes.has(v.rest.split('/')[0]!), `prefijo REST no permitido (${r.name})`).toBe(true)
          expect(v.columns.length, `${r.name} REST sin columnas`).toBeGreaterThan(0)
        }
        if (v.rest && v.restBlocked) expect(v.restBlocked.length, r.name).toBeGreaterThan(10)
        for (const a of [v.endpoint, v.export]) {
          if (!a) continue
          expect(a, r.name).toMatch(ACTION_RE)
          expect(allowed.has(a), `${a} falta en allowed_actions.txt (${r.name})`).toBe(true)
        }
      }
    }
  })

  it('las etiquetas de columnas y de reportes están en español legible', () => {
    const raw = /_|[a-z][A-Z]/
    for (const r of REPORTS) {
      expect(raw.test(r.label), `etiqueta de reporte: ${r.name} → ${r.label}`).toBe(false)
      for (const v of r.views) for (const c of v.columns) expect(raw.test(c.label), `${r.name}.${c.key} → ${c.label}`).toBe(false)
    }
  })

  it('todos los reportes están registrados para su hoja del menú', () => {
    const registered = new Set(registry.flatMap((e) => e.names))
    expect(registered.has('section:reportes')).toBe(true)
    for (const r of REPORTS) expect(registered.has(r.name), r.name).toBe(true)
  })

  it('marca los específicos de China', () => {
    expect(reportByName('daily-operation')?.china).toBe(true)
    expect(reportByName('muck-truck-lift-summary')?.china).toBe(true)
    expect(reportByName('licheng-summary')?.china).toBe(false)
  })

  it('muestra representativa: kilometraje, conexión, alarmas', () => {
    const km = reportByName('licheng-dayMonth-detail')!
    expect(km.kind).toBe('report')
    expect(km.views[0]!.endpoint).toBe('StandardReportLiChengAction_detail')
    expect(km.views[0]!.export).toBe('StandardReportLiChengAction_detailExcel2')
    expect(km.views[0]!.columns.map((c) => c.key)).toEqual(expect.arrayContaining(['vehiIdno', 'companyName', 'liCheng']))
    expect(reportByName('login-detail')?.kind).toBe('report')
    const alarms = reportByName('alarm-detail')!
    expect(alarms.views[0]!.endpoint).toBe('StandardReportAlarmAction_detail')
    expect(alarms.views[0]!.extra).toHaveProperty('handleStatus')
    expect(reportByName('subiao-abnormality-report')).toBeDefined()
  })

  it('los reportes con vista por vehículo y por conductor/empresa las distinguen', () => {
    const multi = REPORTS.filter((r) => r.views.length > 1)
    expect(multi.length).toBeGreaterThan(10)
    for (const r of multi) expect(new Set(r.views.map((v) => v.id)).size).toBeGreaterThan(1)
  })

  it('el formato de fecha alternativo existe solo para fecha y fecha con hora', () => {
    const v = REPORTS[0]!.views[0]!
    expect(altDates({ ...v, dates: 'date' })).toBe('datetime')
    expect(altDates({ ...v, dates: 'datetime' })).toBe('date')
    expect(altDates({ ...v, dates: 'month' })).toBeNull()
  })
})
