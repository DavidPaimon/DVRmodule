import { localInputToIso, nowLocalInput, toLocalInput } from '../../shared/lib/datetime'
import { choice, num, opts, txt } from './form/builders'
import type { Check, Field, Values } from './form/schema'
import type { UpgradeVariant } from './ops'

export const UPGRADE_TYPES = opts(['0', 'Terminal'], ['100', 'ADAS'], ['101', 'DSM'], ['102', 'TPMS'], ['103', 'BSD'])

const port = (id: string, label: string): Field => num(id, label, { min: 0, max: 65535 })

export function upgradeSchema(v: UpgradeVariant): { main: Field[]; more: Field[]; checks: Check[] } {
  const subiao = v === 'subiao'
  const main: Field[] = [
    txt('name', 'Nombre de la tarea', 64, { req: true }),
    ...(subiao ? [choice('type', 'Tipo de actualización', UPGRADE_TYPES, '0')] : []),
    txt('soft', 'Versión de destino', 64, { req: subiao }),
    ...(subiao ? [] : [txt('softInner', 'Versión interna de destino', 9, { hint: 'Indica al menos una de las dos versiones.' })]),
    { kind: 'datetime', id: 'begin', label: 'Inicio', required: true },
    { kind: 'datetime', id: 'end', label: 'Fin', required: true },
  ]
  const more: Field[] = [
    txt('url', 'Dirección del archivo (URL)', 256),
    txt('dName', 'Punto de marcación', 32),
    txt('dUser', 'Usuario de descarga', 32),
    { kind: 'secret', id: 'dPwd', label: 'Contraseña de descarga', max: 32 },
    txt('address', 'Dirección del servidor', 256),
    port('tcpPort', 'Puerto TCP'),
    port('udpPort', 'Puerto UDP'),
    txt('proId', 'Fabricante', 32),
    txt('hardVer', 'Versión de hardware', 32),
    txt('softVer', 'Versión de firmware', 32),
    num('limitTime', 'Límite de conexión al servidor', { min: 0, max: 999999999, unit: 's' }),
  ]
  const checks: Check[] = [
    (x) =>
      !subiao && String(x.soft ?? '').trim() === '' && String(x.softInner ?? '').trim() === ''
        ? ['soft', 'Indica la versión de destino o la versión interna.']
        : undefined,
    (x) => (String(x.begin) !== '' && String(x.end) !== '' && String(x.begin) > String(x.end) ? ['end', 'El fin no puede ser anterior al inicio.'] : undefined),
  ]
  return { main, more, checks }
}

const keysOf = (v: UpgradeVariant) => {
  const s = upgradeSchema(v)
  return [...s.main, ...s.more].map((f) => f.id)
}

export function upgradeDefaults(v: UpgradeVariant): Values {
  const out: Values = {}
  for (const k of keysOf(v)) out[k] = k === 'type' ? '0' : ''
  out.begin = nowLocalInput()
  out.end = nowLocalInput(60 * 24)
  return out
}

export function fromServer(v: UpgradeVariant, row: Record<string, unknown>): Values {
  const out = upgradeDefaults(v)
  for (const k of keysOf(v)) if (row[k] !== undefined && row[k] !== null) out[k] = String(row[k])
  out.begin = toLocalInput(row.begin)
  out.end = toLocalInput(row.end)
  return out
}

/** `permitIds` (autorización automática de versiones) se conserva tal cual al editar; el selector de versiones no está clonado. */
export function toServer(v: UpgradeVariant, x: Values, id?: number, permitIds?: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of keysOf(v)) out[k] = String(x[k] ?? '').trim()
  out.begin = localInputToIso(String(x.begin))
  out.end = localInputToIso(String(x.end))
  if (id !== undefined) out.id = id
  if (permitIds !== undefined && permitIds !== null) out.permitIds = permitIds
  return out
}
