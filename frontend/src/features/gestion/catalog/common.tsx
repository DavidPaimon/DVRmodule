import { md5 } from '../../../shared/lib/md5'
import { UserFacingError } from '../engine/errors'
import { fetchList, postForm } from '../engine/transport'
import type { ActionSpec, Column, Field, Option, Row } from '../engine/types'
import { getPath, showDate, showDateTime, text } from '../engine/values'

/** Texto sin caracteres CJK: el CMS devuelve algunos estados en chino y no deben llegar a la pantalla. */
export function noCjk(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  return /[㐀-鿿]/.test(s) ? '' : s
}

export const opt = (value: string | number, label: string): Option => ({ value: String(value), label })

export const ESTADO_VEHICULO: Option[] = [opt(0, 'Normal'), opt(1, 'En reparación'), opt(2, 'Inhabilitado'), opt(3, 'Servicio vencido')]
export const FILTRO_ESTADO_VEHICULO: Option[] = [opt(4, 'Todos'), opt(0, 'Normal'), opt(5, 'En línea'), opt(6, 'Fuera de línea'), opt(1, 'En reparación'), opt(2, 'Inhabilitado'), opt(3, 'Servicio vencido')]
export const COLOR_PLACA: Option[] = [
  opt(1, 'Azul'), opt(2, 'Amarilla'), opt(3, 'Negra'), opt(4, 'Blanca'), opt(5, 'Verde'), opt(9, 'Otro'), opt(0, 'Sin definir'),
  opt(93, 'Amarillo y verde'), opt(224, 'Amarillo y verde (FJ)'), opt(225, 'Verde y blanco (FJ)'), opt(91, 'Amarillo agrícola'), opt(92, 'Verde agrícola'), opt(94, 'Verde degradado'),
]
export const TIPO_VEHICULO: Option[] = [
  opt(0, 'Sin definir'), opt(5, 'Carga'), opt(2, 'Pasajeros (ordinario)'), opt(3, 'Pasajeros (rural)'), opt(15, 'Bus'), opt(14, 'Ruta de línea'), opt(13, 'Urbano'), opt(12, 'Turístico'),
  opt(20, 'Pasajeros (pequeño)'), opt(21, 'Pasajeros (personalizado)'), opt(4, 'Taxi'), opt(18, 'Transporte por aplicación'), opt(16, 'Particular'), opt(17, 'Escolar'),
  opt(1, 'Mercancías peligrosas'), opt(6, 'Volqueta'), opt(7, 'Saneamiento'), opt(8, 'Mezcladora de concreto'), opt(9, 'Excavadora'), opt(11, 'Construcción'), opt(19, 'Embarcación'), opt(10, 'Otro'),
]
export const TIPO_DISPOSITIVO: Option[] = [opt(7, 'Video'), opt(5, 'Posicionamiento'), opt(8, 'Portátil'), opt('-7', 'Video con defensa principal')]
export const INSTALL_OPTIONS: Option[] = [opt(1, 'Instalado'), opt(0, 'Sin instalar')]
export const SI_NO: Option[] = [opt(1, 'Sí'), opt(0, 'No')]

export const labelOf = (options: Option[], value: unknown): string => options.find((o) => o.value === String(value))?.label ?? text(value)

/** Columna de texto simple. */
export const col = (key: string, header: string, path = key, extra: Partial<Column> = {}): Column => ({ key, header, path, ...extra })
export const colMap = (key: string, header: string, options: Option[], path = key): Column => ({ key, header, render: (r) => labelOf(options, getPath(r, path)) })
export const colDate = (key: string, header: string, path = key): Column => ({ key, header, render: (r) => showDate(getPath(r, path)) })
export const colDateTime = (key: string, header: string, path = key): Column => ({ key, header, render: (r) => showDateTime(getPath(r, path)) })
export const colClean = (key: string, header: string, path = key): Column => ({ key, header, render: (r) => noCjk(getPath(r, path)) || '—' })

export const str = (r: Row, path: string): string => {
  const v = getPath(r, path)
  return v === null || v === undefined ? '' : String(v)
}

/** Placa → id numérico del vehículo (consulta de solo lectura); error claro si no existe. */
export async function resolveVehicleId(plate: unknown): Promise<string> {
  const p = String(plate ?? '').trim()
  const found = await fetchList({ action: 'StandardVehicleAction_loadVehicles', query: { type: '1', vehicleManager: 'true' }, page: 1, rp: 20, params: { name: p, types: '1' } })
  const hit = found.rows.find((r) => String(r.vid ?? '').toLowerCase() === p.toLowerCase())
  if (!hit) throw new UserFacingError(`No existe un vehículo con la placa «${p}». Revisa que esté escrita igual que en Vehículos.`)
  return String(hit.id)
}

export const PASSWORD_PATTERN = /^.{4,16}$/

/** Acción «Cambiar contraseña»: la contraseña viaja en el cuerpo (MD5 como exige el CMS), nunca en la URL. */
export function passwordAction(opts: { type?: string; idOf: (row: Row) => string; subject: string }): ActionSpec {
  const fields: Field[] = [
    { name: 'password', label: 'Contraseña nueva', type: 'password', required: true, maxLength: 16, pattern: PASSWORD_PATTERN, patternMessage: 'La contraseña debe tener entre 4 y 16 caracteres.' },
    {
      name: 'confirm',
      label: 'Repite la contraseña',
      type: 'password',
      required: true,
      maxLength: 16,
      validate: (v, values) => (v !== values.password ? 'Las contraseñas no coinciden.' : undefined),
    },
  ]
  return {
    id: 'password',
    label: 'Cambiar contraseña',
    adminOnly: true,
    fields,
    success: (name) => `Se cambió la contraseña de ${opts.subject} «${name}».`,
    run: async (rows, values) => {
      const row = rows[0] as Row
      const body: Record<string, string> = { super: '1', id: opts.idOf(row), encryptPwd: md5(String(values.password)) }
      if (opts.type) body.type = opts.type
      await postForm('StandardLoginAction_changePassword', body)
    },
  }
}
