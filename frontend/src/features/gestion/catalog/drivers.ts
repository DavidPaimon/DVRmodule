import { defaultBuild } from '../engine/crud'
import { UserFacingError } from '../engine/errors'
import { cmsRead } from '../engine/transport'
import type { EntityConfig, Field, Row } from '../engine/types'
import { col, colDate, opt, str } from './common'

const SEXO = [opt(1, 'Hombre'), opt(2, 'Mujer')]
const t = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })

/** TODO-verificar: formulario y respuesta de conductores inferidos del código (el listado del servidor de prueba estaba vacío). */
const fields: Field[] = [
  t('name', 'Nombre', 30, { required: true, section: 'Datos personales' }),
  { name: 'sex', label: 'Sexo', type: 'select', options: SEXO, required: true, asNumber: true, default: '1', section: 'Datos personales' },
  { name: 'company.id', label: 'Empresa', type: 'company', required: true, section: 'Datos personales' },
  { name: 'birth', label: 'Fecha de nacimiento', type: 'date', required: true, section: 'Datos personales' },
  t('contact', 'Teléfono', 30, { required: true, section: 'Datos personales' }),
  t('cardNumber', 'Número de documento', 18, { required: true, section: 'Datos personales' }),
  t('address', 'Domicilio', 20, { section: 'Datos personales' }),
  t('birthplace', 'Lugar de nacimiento', 20, { section: 'Datos personales' }),
  t('nationality', 'Nacionalidad', 20, { section: 'Datos personales' }),
  t('educationalLevel', 'Nivel educativo', 20, { section: 'Datos personales' }),
  t('jobNum', 'Número de trabajo', 20, { required: true, section: 'Licencia' }),
  t('licenseNum', 'Número de licencia', 20, { required: true, section: 'Licencia' }),
  t('licenseType', 'Categoría de la licencia', 20, { required: true, section: 'Licencia' }),
  { name: 'rushDate', label: 'Fecha de la primera licencia', type: 'date', required: true, section: 'Licencia' },
  { name: 'startTime', label: 'Fecha de expedición', type: 'date', required: true, section: 'Licencia' },
  { name: 'validity', label: 'Vencimiento de la licencia', type: 'date', required: true, section: 'Licencia' },
  { name: 'reminderDays', label: 'Días de aviso antes del vencimiento', type: 'number', integer: true, min: 0, max: 999999, required: true, section: 'Licencia' },
  t('card', 'Tarjeta IC', 20, { advanced: true }),
  t('certificatesType', 'Tipo de certificado', 20, { advanced: true }),
  t('qualificationCertificateTatus', 'Estado del certificado de cualificación', 20, { advanced: true }),
  t('transportCertificate', 'Certificado de transporte', 30, { advanced: true }),
  t('supervisionCardNum', 'Número de tarjeta de supervisión', 20, { advanced: true }),
  t('nuclearAuthority', 'Autoridad emisora', 30, { advanced: true }),
  t('area', 'Zona', 20, { advanced: true }),
  t('bankCardNumber', 'Cuenta bancaria', 30, { advanced: true }),
]

export const drivers: EntityConfig = {
  id: 'conductores',
  menuName: 'AllDriverInfo',
  title: 'Conductores',
  description: 'Fichas de conductores y vencimiento de licencias.',
  singular: 'conductor',
  gender: 'm',
  privileges: { create: [37], edit: [37], remove: [37] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'name'),
  list: {
    action: 'StandardDriverAction_loadDrivers',
    query: { type: '1' },
    searchParam: 'name',
    searchPlaceholder: 'Texto a buscar',
    filters: [
      {
        param: 'types',
        label: 'Buscar por',
        type: 'select',
        default: '0',
        options: [
          { value: '0', label: 'Todo' }, { value: '1', label: 'Nombre' }, { value: '2', label: 'Empresa' }, { value: '3', label: 'Documento' }, { value: '4', label: 'Placa' },
          { value: '6', label: 'Teléfono' }, { value: '7', label: 'Número de trabajo' },
        ],
      },
    ],
  },
  columns: [
    col('name', 'Nombre', 'name', { primary: true }),
    col('jobNum', 'Nº de trabajo'),
    col('contact', 'Teléfono'),
    col('cardNumber', 'Documento'),
    col('licenseType', 'Categoría'),
    colDate('validity', 'Vence la licencia'),
    col('company', 'Empresa'),
    col('vehiIDNO', 'Placa'),
  ],
  fields,
  find: { action: 'StandardDriverAction_findDriver', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.driver ?? resp.info ?? {}) as Row },
  save: {
    action: 'StandardDriverAction_mergeDriver',
    encoding: 'json-field',
    build: async (values, original, mode, initial) => {
      const id = original ? str(original, 'id') : undefined
      for (const k of ['cardNumber', 'licenseNum', 'contact'] as const) {
        const v = String(values[k] ?? '').trim()
        if (v && (mode === 'create' || v !== initial?.[k])) await assertDriverUnique(k, v, id)
      }
      return defaultBuild(drivers, values, original, mode, initial)
    },
  },
  check: (v) => (v.startTime && v.validity && String(v.startTime) >= String(v.validity) ? { validity: 'La expedición debe ser anterior al vencimiento.' } : {}),
  remove: {
    action: 'StandardDriverAction_deleteDriver',
    idParam: 'id',
    batch: { action: 'StandardDriverAction_deleteDrivers', idsParam: 'id' },
    blockedReason: (r) => (r.enable === 1 ? 'Está asociado a un vehículo. Quítalo del vehículo antes de borrarlo.' : undefined),
  },
  removeNote: 'No se puede restaurar.',
}

/** Comprueba que el documento, la licencia o el teléfono no estén ya registrados (`isUnique=true` significa que YA existe). */
export async function assertDriverUnique(kind: 'cardNumber' | 'licenseNum' | 'contact', value: string, id?: string): Promise<void> {
  const type = { cardNumber: undefined, licenseNum: 1, contact: 3 }[kind]
  const r = await cmsRead<{ isUnique?: boolean }>('StandardDriverAction_checkCarNumberUnique', { id, carNumber: value, type })
  if (r.isUnique) throw new UserFacingError('Ya existe un conductor con ese dato. Revisa el documento, la licencia o el teléfono.')
}
