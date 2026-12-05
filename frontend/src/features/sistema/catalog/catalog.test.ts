import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALL_SCREENS, GROUPS } from './index'
import { ALARM_CATALOG } from './alarmCatalog'
import { FLAG_LABELS } from './flagLabels'
import { APP_PARAMS } from './appParams.generated'
import { MAP_NAMES } from './mapas'
import { REPORT_CONFIG } from '../engine/api'
import { readValues, toBody, validateField } from '../engine/model'
import type { FieldDef, ListDef, ScreenDef } from '../engine/types'

const ACTION_RE = /^[A-Za-z]+Action_[A-Za-z0-9_]+$/
// Mismo patrón que backend/app/core/allowed_rest.py (primer segmento admite guion).
const REST_RE = /^[A-Za-z][A-Za-z0-9_-]*(\/[A-Za-z0-9_]+)+$/

// Bits documentados en docs/analisis/23-server-management.md §D-F (el orden es el contrato con el servidor).
const EXPECTED_BITS: Record<string, number> = {
  configFunctionDataReport: 13, cloudDisplayManagement: 15, kanbanManagement: 5, safeManagement: 16, historyBack: 1, operaManagement: 26, commonManagementStd: 50,
  vehicleDataReport: 20, otherDataReport: 18, ledgerReport: 17, vehicleSupervisionReport: 12, electricFenceReport: 3, sensorDataReport: 14,
  regulatoryAssessmentReport: 12, operationFaultReport: 7, safeConfigDataReport: 12, dirtyManagement: 2,
}

function fieldsOf(s: ScreenDef): FieldDef[] {
  if (s.kind === 'settings') return s.sections.flatMap((x) => x.fields)
  if (s.kind === 'list') return s.list.form ?? []
  return []
}

const remoteActions = (fields: FieldDef[]) => fields.filter((f) => f.remote && !f.remote.rest).map((f) => f.remote!.action)
const SRV = 'StandardServerAction_standardServerList'

/** Acciones `.action` del CMS que usa una pantalla (las REST se validan aparte). */
function actionsOf(s: ScreenDef): string[] {
  if (s.kind === 'settings') return [s.load?.action ?? REPORT_CONFIG, ...s.sections.map((x) => x.save?.action), ...remoteActions(fieldsOf(s))].filter((a): a is string => Boolean(a))
  if (s.kind === 'list') {
    const l = s.list
    const own = l.transport === 'rest' ? [] : [l.action, l.addAction, l.saveAction, l.deleteAction]
    const child = l.child ? [] : []
    return [...own, ...child, ...remoteActions(l.form ?? [])].filter((a): a is string => Boolean(a))
  }
  if (s.kind === 'custom') {
    return {
      overview: ['StandardServerAction_allserver'],
      oneClickIp: ['StandardServerAction_loginGet', 'StandardServerAction_obtainIp', 'StandardServerAction_SaveIP'],
      logs: ['StandardUserLogAction_query'],
      dbMaintenance: ['StandardServerAction_getCreatIndexStatus'],
      resources: [SRV, 'StandardServerAction_loadServerResourceUsage'],
      streaming: [SRV],
      storageConfig: [SRV, 'StandardServerAction_serverStorageConfigInfo'],
    }[s.custom]
  }
  return []
}

function restPathsOf(s: ScreenDef): string[] {
  const out: string[] = []
  const walk = (l: ListDef) => {
    if (l.transport === 'rest') out.push(...[l.action, l.addAction, l.saveAction, l.deleteAction].filter((a): a is string => Boolean(a)))
    out.push(...(l.form ?? []).filter((f) => f.remote?.rest).map((f) => f.remote!.action))
    if (l.child) walk(l.child.def({ id: 1, dataType: 'x' }))
  }
  if (s.kind === 'list') walk(s.list)
  if (s.kind === 'custom' && s.custom === 'streaming') out.push('server/stream/vehicle/info', 'server/stream/user/info')
  if (s.kind === 'settings') for (const sec of s.sections) for (const a of sec.actions ?? []) out.push(a.id === 'probar-sms' ? 'test-mailboxAndSMS/sms' : 'test-mailboxAndSMS/mailbox')
  return out
}

describe('catálogo de Sistema', () => {
  it('cubre el menú del análisis 23 (>= 57 pantallas) con ids únicos y grupos válidos', () => {
    expect(ALL_SCREENS.length).toBeGreaterThanOrEqual(57)
    const ids = ALL_SCREENS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(GROUPS.reduce((n, g) => n + g.screens.length, 0)).toBe(ALL_SCREENS.length)
  })

  it.each(ALL_SCREENS.map((s) => [s.id, s] as const))('esquema de «%s»', (_id, s) => {
    expect(s.title.length).toBeGreaterThan(2)
    if (s.kind === 'blocked') return expect(s.reason.length).toBeGreaterThan(20)
    for (const a of actionsOf(s)) expect(a, `acción ${a}`).toMatch(ACTION_RE)
    for (const p of restPathsOf(s)) expect(p, `ruta REST ${p}`).toMatch(REST_RE)
    const fields = fieldsOf(s)
    const keys = fields.map((f) => f.key)
    expect(new Set(keys).size, 'claves de campo únicas').toBe(keys.length)
    for (const f of fields) {
      expect(f.label.length).toBeGreaterThan(1)
      if (f.type === 'select' && !f.remote) expect(f.options?.length, `${f.key} sin opciones`).toBeGreaterThan(0)
      if (f.type === 'multi') expect(f.options?.length).toBeGreaterThan(0)
      if (f.type === 'flags') expect(f.flags?.length).toBeGreaterThan(0)
      if (f.type === 'secret') expect(f.default, 'un secreto no lleva valor por defecto').toBeUndefined()
      if (f.min !== undefined && f.max !== undefined) expect(f.min).toBeLessThanOrEqual(f.max)
      if (f.type === 'number' && f.default !== undefined) expect(validateField(f, String(f.default), {}), `${f.key} default fuera de rango`).toBeUndefined()
    }
    if (s.kind === 'settings') {
      expect(s.sections.length).toBeGreaterThan(0)
      for (const sec of s.sections) {
        if (sec.fields.some((f) => f.type !== 'readonly')) expect(sec.save?.action ?? sec.disabledReason, `sección ${sec.id} sin guardado`).toBeTruthy()
        // Con una respuesta vacía del CMS el armado de parámetros no debe fallar.
        const { values } = readValues(sec.fields, {})
        expect(() => toBody(sec, values, {})).not.toThrow()
      }
    }
    if (s.kind === 'list') {
      expect(s.list.columns.length).toBeGreaterThan(0)
      if (s.list.saveAction) expect(s.list.form?.length).toBeGreaterThan(0)
    }
  })

  it('las banderas posicionales tienen el número de bits documentado', () => {
    for (const [k, n] of Object.entries(EXPECTED_BITS)) expect(FLAG_LABELS[k]?.length, k).toBe(n)
    expect(MAP_NAMES).toHaveLength(13)
  })

  it('parámetros de aplicación y catálogo de alarmas completos', () => {
    expect(Object.values(APP_PARAMS).map((a) => a.length)).toEqual([25, 20, 62])
    expect(ALARM_CATALOG).toHaveLength(236)
    expect(new Set(ALARM_CATALOG.map((a) => a[0])).size).toBe(236)
  })

  it('docs/acciones-pendientes-sistema.txt lista exactamente las acciones que usa el catálogo', () => {
    const used = new Set(ALL_SCREENS.flatMap(actionsOf))
    const file = readFileSync(resolve(process.cwd(), '../docs/acciones-pendientes-sistema.txt'), 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    expect(new Set(file)).toEqual(used)
    expect([...file].sort()).toEqual(file)
  })

  it('los prefijos REST usados están en la lista permitida del backend', () => {
    const allowed = new Set(
      readFileSync(resolve(process.cwd(), '../backend/app/core/allowed_rest_prefixes.txt'), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean),
    )
    const prefixes = new Set(ALL_SCREENS.flatMap(restPathsOf).map((p) => p.split('/')[0]))
    expect(prefixes.size).toBeGreaterThan(4)
    for (const p of prefixes) expect(allowed.has(p as string), `prefijo ${p}`).toBe(true)
  })

  it('todas las acciones del catálogo están en la lista permitida del backend', () => {
    const allowed = new Set(
      readFileSync(resolve(process.cwd(), '../backend/app/core/allowed_actions.txt'), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean),
    )
    const missing = [...new Set(ALL_SCREENS.flatMap(actionsOf))].filter((a) => !allowed.has(a))
    expect(missing).toEqual([])
  })
})
