import type { CmsParams } from '../../../shared/api/cms'
import { codesOfGroup, typeParam, type AlarmGroupId } from '../alarmTypes'
import { inputToServer, rangeFor } from '../../../shared/lib/datetime'
import type { FilterDef } from './types'

export type FilterValues = Record<string, string>

export function defaultValues(filters: FilterDef[]): FilterValues {
  const v: FilterValues = {}
  for (const f of filters) {
    if (f.kind === 'dates') {
      const r = rangeFor(f.preset ?? 'today')
      v.begin = r.begin
      v.end = r.end
    } else if (f.kind === 'alarmGroup') v.group = ''
    else v[f.key] = f.kind === 'select' ? (f.options[0]?.value ?? '') : ''
  }
  return v
}

/** Convierte los valores del formulario en parámetros del CMS. */
export function buildParams(filters: FilterDef[], values: FilterValues): CmsParams {
  const p: CmsParams = {}
  for (const f of filters) {
    if (f.kind === 'dates') {
      if (values.begin) p.begintime = inputToServer(values.begin)
      if (values.end) p.endtime = inputToServer(values.end, true)
    } else if (f.kind === 'alarmGroup') {
      const g = values.group
      if (g) p[f.param ?? 'type'] = typeParam(codesOfGroup(g as AlarmGroupId))
    } else {
      const v = (values[f.key] ?? '').trim()
      if (v) p[f.key] = v
      else if (f.kind === 'text' && f.emptyValue !== undefined) p[f.key] = f.emptyValue
    }
  }
  return p
}

export function validateValues(filters: FilterDef[], values: FilterValues): string | undefined {
  if (filters.some((f) => f.kind === 'dates') && values.begin && values.end && values.begin > values.end) {
    return 'La fecha de inicio debe ser anterior a la de fin.'
  }
  return undefined
}

const storeKey = (id: string) => `dvr:seg:filtros:${id}`

/** Recuerda el último valor de cada filtro (excepto las fechas, que arrancan en el rango por defecto). */
export function loadValues(id: string, filters: FilterDef[]): FilterValues {
  const base = defaultValues(filters)
  try {
    const raw = localStorage.getItem(storeKey(id))
    if (!raw) return base
    const saved = JSON.parse(raw) as FilterValues
    for (const k of Object.keys(base)) if (k !== 'begin' && k !== 'end' && typeof saved[k] === 'string') base[k] = saved[k]
  } catch {
    /* almacenamiento no disponible o corrupto: se usan los valores por defecto */
  }
  return base
}

export function saveValues(id: string, values: FilterValues): void {
  try {
    const rest = { ...values }
    delete rest.begin
    delete rest.end
    localStorage.setItem(storeKey(id), JSON.stringify(rest))
  } catch {
    /* sin almacenamiento: no se recuerda */
  }
}
