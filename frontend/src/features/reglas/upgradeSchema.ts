import { num, txt } from './form/builders'
import type { Check, Field, Values } from './form/schema'

export const UPGRADE_MAIN: Field[] = [
  txt('name', 'Nombre de la tarea', 64, { req: true }),
  txt('soft', 'Versión de destino', 64),
  txt('softInner', 'Versión interna de destino', 9, { hint: 'Indica al menos una de las dos versiones.' }),
  { kind: 'datetime', id: 'begin', label: 'Inicio', required: true },
  { kind: 'datetime', id: 'end', label: 'Fin', required: true },
]

const port = (id: string, label: string): Field => num(id, label, { min: 0, max: 65535 })

export const UPGRADE_MORE: Field[] = [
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

export const UPGRADE_CHECKS: Check[] = [
  (v) => (String(v.soft ?? '').trim() === '' && String(v.softInner ?? '').trim() === '' ? ['soft', 'Indica la versión de destino o la versión interna.'] : undefined),
  (v) => (String(v.begin) !== '' && String(v.end) !== '' && String(v.begin) > String(v.end) ? ['end', 'El fin no puede ser anterior al inicio.'] : undefined),
]

export const UPGRADE_KEYS = [...UPGRADE_MAIN, ...UPGRADE_MORE].map((f) => f.id)

const pad = (n: number) => String(n).padStart(2, '0')
export const nowLocal = (offsetMin = 0) => {
  const d = new Date(Date.now() + offsetMin * 60_000)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** El CMS usa «aaaa-mm-dd hh:mm:ss»; el campo del navegador, «aaaa-mm-ddThh:mm». */
export const toServerDate = (v: string) => (v ? `${v.replace('T', ' ')}${v.length === 16 ? ':00' : ''}` : '')
export const fromServerDate = (v: unknown) => String(v ?? '').replace(' ', 'T').slice(0, 16)

export function upgradeDefaults(): Values {
  const out: Values = {}
  for (const k of UPGRADE_KEYS) out[k] = ''
  out.begin = nowLocal()
  out.end = nowLocal(60 * 24)
  return out
}

export function fromServer(row: Record<string, string | number>): Values {
  const out = upgradeDefaults()
  for (const k of UPGRADE_KEYS) if (row[k] !== undefined && row[k] !== null) out[k] = String(row[k])
  out.begin = fromServerDate(row.begin)
  out.end = fromServerDate(row.end)
  return out
}

export function toServer(v: Values, id?: number): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  if (id !== undefined) out.id = id
  for (const k of UPGRADE_KEYS) out[k] = String(v[k] ?? '').trim()
  out.begin = toServerDate(String(v.begin))
  out.end = toServerDate(String(v.end))
  return out
}
