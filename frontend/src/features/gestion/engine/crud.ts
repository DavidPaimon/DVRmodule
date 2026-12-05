import { cmsRead, postBody, postForm, postJsonField, readRest } from './transport'
import type { EntityConfig, Field, Mode, Row, Values } from './types'
import { getPath, recordToValues, setPath } from './values'
import { isEmpty } from './validate'

const SKIP = new Set(['companys', 'ownCompanys', 'result', 'pagination', 'accountList', 'relations', 'isExistChild', 'companyName'])

/** Registro único de una respuesta `find*`: el primer objeto que no sea auxiliar. */
export function pickRecord(resp: Row): Row {
  for (const [k, v] of Object.entries(resp)) {
    if (SKIP.has(k)) continue
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Row
  }
  return resp
}

export async function loadRecord(cfg: EntityConfig, row: Row): Promise<Row> {
  if (!cfg.find) return row
  const params: Record<string, string> = { ...(cfg.find.query ?? {}), [cfg.find.idParam]: String(cfg.rowId(row)) }
  for (const [param, key] of Object.entries(cfg.find.rowParams ?? {})) params[param] = String(row[key] ?? '')
  const f = cfg.find
  const resp = f.rest ? (f.method === 'POST' ? await postForm<Row>(f.action, params, undefined, { rest: true }) : await readRest<Row>(f.action, params)) : await cmsRead<Row>(f.action, params)
  return (cfg.find.pick ?? pickRecord)(resp)
}

export function initialValues(cfg: EntityConfig, record: Row | null): Values {
  if (!record) {
    const v: Values = {}
    for (const f of cfg.fields) v[f.name] = f.default ?? (f.type === 'checkbox' ? false : '')
    return v
  }
  return cfg.toValues ? cfg.toValues(record) : recordToValues(record, cfg.fields)
}

/** El cliente original envía objetos Date (medianoche local, serializados en ISO UTC); se replica igual. */
export function localDateToCms(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(v)
  if (!m) return v
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)).toISOString()
}

function encode(f: Field, v: unknown, original: unknown): unknown {
  if (f.type === 'checkbox') return f.asNumber || typeof original === 'number' ? (v ? 1 : 0) : Boolean(v)
  if (f.type === 'date' || f.type === 'datetime') return isEmpty(v) ? '' : f.dateRaw ? String(v) : localDateToCms(String(v))
  if (isEmpty(v)) return f.asNumber || f.type === 'number' ? null : ''
  if (f.type === 'number' || f.asNumber || f.type === 'company') return Number(String(v).replace(',', '.'))
  return typeof v === 'string' ? v.trim() : v
}

/** Por omisión: el registro original con solo los campos que el usuario cambió (al crear, todos los rellenos). */
export function defaultBuild(cfg: EntityConfig, values: Values, original: Row | null, mode: Mode, initial: Values | null): Row {
  let out: Row = mode === 'create' || !original ? {} : { ...original }
  for (const f of cfg.fields) {
    if (f.only && f.only !== mode) continue
    if (f.createOnly && mode !== 'create') continue
    if (f.type === 'password' && isEmpty(values[f.name])) continue
    const v = values[f.name]
    const changed = mode === 'create' ? !isEmpty(v) || f.type === 'checkbox' : !initial || v !== initial[f.name]
    if (!changed) continue
    out = setPath(out, f.name, encode(f, v, original ? getPath(original, f.name) : undefined))
  }
  return out
}

export async function saveEntity(cfg: EntityConfig, values: Values, original: Row | null, initial: Values | null, mode: Mode): Promise<unknown> {
  const save = cfg.save
  if (!save) throw new Error('Esta pantalla no permite guardar.')
  const payload = save.build ? await save.build(values, original, mode, initial) : defaultBuild(cfg, values, original, mode, initial)
  const query = await save.query?.(values, original, mode)
  const action = mode === 'edit' && save.updateAction ? save.updateAction : save.action
  if (save.encoding === 'body') return postBody(action, payload, query)
  if (save.encoding === 'form') return postForm(action, Object.fromEntries(Object.entries(payload as Row).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])), query, { rest: save.rest })
  return postJsonField(action, payload, query, { rest: save.rest })
}

/** Borrado: el CMS borra por GET (con la pasarela y su token CSRF); algunos REST por POST. */
export async function removeRows(cfg: EntityConfig, rows: Row[]): Promise<void> {
  const rm = cfg.remove
  if (!rm) throw new Error('Esta pantalla no permite borrar.')
  const ids = rows.map((r) => String(cfg.rowId(r)))
  if (rows.length > 1 && rm.batch) {
    await cmsRead(rm.batch.action, { ...(rm.batch.extra ?? {}), [rm.batch.idsParam]: ids.join(',') })
    return
  }
  for (const id of ids) {
    const method = rm.method ?? (rm.rest ? 'POST' : 'GET')
    const params = { ...(rm.extra ?? {}), [rm.idParam]: id }
    if (method === 'POST') await postForm(rm.action, params, undefined, { rest: rm.rest })
    else if (rm.rest) await readRest(rm.action, params)
    else await cmsRead(rm.action, params)
  }
}

/** Texto con artículo: «el vehículo «ABC»», «la empresa «X»». */
export function nombrar(cfg: EntityConfig, name: string): string {
  return `${cfg.gender === 'f' ? 'la' : 'el'} ${cfg.singular} «${name}»`
}
