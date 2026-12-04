import { UserFacingError } from '../engine/errors'
import type { ActionSpec, EntityConfig, Field, Row, Values } from '../engine/types'
import { postJsonField } from '../engine/transport'
import { showDate } from '../engine/values'
import { col, COLOR_PLACA, colMap, opt, str } from './common'

/** Textos de vencimiento que el CMS devuelve en chino, traducidos. */
const FRASES: Record<string, string> = {
  未购买保险: 'Sin seguro',
  无维修: 'Sin reparaciones',
  无任何服务: 'Sin servicio',
  无到期日: 'Sin fecha',
  无保养: 'Sin mantenimiento',
}
const ESTADOS: Record<string, string> = {
  行驶证已过期: 'Licencia de circulación vencida',
  运输证已过期: 'Certificado de transporte vencido',
  保险已过期: 'Seguro vencido',
  服务已到期: 'Servicio vencido',
}

export function maturityText(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value).trim()
  if (!s) return '—'
  if (FRASES[s]) return FRASES[s] as string
  if (/[㐀-鿿]/.test(s)) return 'Revisar'
  const shown = showDate(s)
  return shown === '—' && /^\d{4}-\d{2}-\d{2}/.test(s) ? 'Sin fecha' : /^\d{4}-\d{2}-\d{2}/.test(s) ? shown : s
}

export function maturityStatus(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value).trim()
  if (!s) return 'Al día'
  const parts = s.split(';').filter(Boolean).map((p) => ESTADOS[p] ?? (/[㐀-鿿]/.test(p) ? 'Vencimiento por revisar' : p))
  return [...new Set(parts)].join('; ')
}

const dateField = (name: string, label: string): Field => ({ name, label, type: 'date' })
const FECHAS: Field[] = [
  dateField('safe', 'Vencimiento del seguro'),
  dateField('driving', 'Vencimiento de la licencia de circulación'),
  dateField('operating', 'Vencimiento del certificado de operación'),
  dateField('repair', 'Vencimiento de la reparación'),
  dateField('service', 'Fin del servicio'),
  dateField('upkeepExpiredTime', 'Próximo mantenimiento'),
  dateField('sim', 'Vencimiento de la SIM'),
  dateField('assessmentExpiration', 'Vencimiento de la evaluación técnica'),
  dateField('onlineVehicleLicenseExpire', 'Vencimiento de la licencia en línea'),
]

const editDates: ActionSpec = {
  id: 'edit-dates',
  label: 'Editar fechas',
  privileges: [310, 48, 140],
  fields: FECHAS,
  success: (name, n) => (n > 1 ? `Se actualizaron las fechas de ${n} vehículos.` : `Se actualizaron las fechas del vehículo «${name}».`),
  run: async (rows: Row[], values: Values) => {
    const dates: Record<string, string> = {}
    for (const f of FECHAS) if (values[f.name]) dates[f.name] = String(values[f.name])
    if (Object.keys(dates).length === 0) throw new UserFacingError('Elige al menos una fecha para actualizar.')
    // El formulario original envía la lista de filas con las fechas elegidas y el resto en null.
    const blank = Object.fromEntries(FECHAS.map((f) => [f.name, null]))
    await postJsonField('StandardVehicleAction_editVehicleMaturitys', rows.map((r) => ({ ...r, ...blank, ...dates })))
  },
}

export const maturity: EntityConfig = {
  id: 'vencimientos',
  menuName: 'MaturityInfo',
  title: 'Vencimientos',
  description: 'Seguro, licencias, servicio y mantenimiento de cada vehículo en un solo lugar.',
  singular: 'vencimiento',
  gender: 'm',
  readOnly: true,
  rowId: (r) => str(r, 'vehiId'),
  rowLabel: (r) => str(r, 'vehiIDNO'),
  list: {
    action: 'StandardVehicleAction_loadVehicleMaturitys',
    query: { type: '1' },
    searchParam: 'name',
    searchPlaceholder: 'Empresa o placa',
    filters: [
      {
        param: 'maturityType',
        label: 'Tipo de vencimiento',
        type: 'select',
        default: '0',
        options: [
          opt(0, 'Todos'), opt(1, 'Seguro'), opt(2, 'Licencia de circulación'), opt(3, 'Certificado de operación'), opt(4, 'Reparación'), opt(5, 'Licencia en línea'), opt(6, 'Fin de servicio'),
          opt(7, 'Evaluación técnica'), opt(8, 'Mantenimiento'), opt(9, 'SIM'),
        ],
      },
      {
        param: 'selecttime',
        label: 'Plazo',
        type: 'select',
        default: '8',
        options: [opt(8, 'Sin filtrar'), opt(9, 'Vencidos en los últimos 7 días'), opt(10, 'Vencen en un mes'), opt(11, 'Vencen este mes'), opt(12, 'Vencieron el mes pasado'), opt(13, 'Vencen el próximo mes')],
      },
    ],
  },
  columns: [
    col('vehiIDNO', 'Placa', 'vehiIDNO', { primary: true }),
    col('companyName', 'Empresa'),
    colMap('plateType', 'Color de la placa', COLOR_PLACA),
    { key: 'safe', header: 'Seguro', render: (r) => maturityText(r.safe) },
    { key: 'driving', header: 'Licencia de circulación', render: (r) => maturityText(r.driving) },
    { key: 'operating', header: 'Certificado de operación', render: (r) => maturityText(r.operating) },
    { key: 'repair', header: 'Reparación', render: (r) => maturityText(r.repair) },
    { key: 'service', header: 'Servicio', render: (r) => maturityText(r.service) },
    { key: 'upkeep', header: 'Mantenimiento', render: (r) => maturityText(r.upkeepExpiredTime) },
    { key: 'sim', header: 'SIM', render: (r) => maturityText(r.sim) },
    { key: 'status', header: 'Estado', render: (r) => maturityStatus(r.status) },
    col('linkPeople', 'Contacto'),
    col('linkPhone', 'Teléfono'),
  ],
  fields: [],
  rowActions: [editDates],
  bulkActions: [editDates],
}
