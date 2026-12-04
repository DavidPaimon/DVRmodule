import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row } from '../engine/types'
import { recordToValues } from '../engine/values'
import { col, colDate, colMap, COLOR_PLACA, resolveVehicleId, str } from './common'

const t = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })
const num = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'number', maxLength, min: 0, ...extra })

const plate = (): Field => t('vehiIdno', 'Placa', 20, { required: true, noSpaces: true, createOnly: true, hint: 'Debe existir en Vehículos.' })
const range = (): Field[] => [
  { name: 'startTime', label: 'Vigente desde', type: 'date', required: true },
  { name: 'endTime', label: 'Vigente hasta', type: 'date', required: true },
  num('reminderDays', 'Días de aviso antes del vencimiento', 6, { integer: true }),
]
const remark = (): Field => ({ name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 128 })
const rangeCheck = (what: string) => (v: Record<string, unknown>) =>
  v.startTime && v.endTime && String(v.endTime) < String(v.startTime) ? { endTime: `El rango de fechas ${what} no es válido: el fin es anterior al inicio.` } : {}

const common = {
  gender: 'f' as const,
  list: { searchParam: 'name', searchPlaceholder: 'Placa' },
}

/** Formularios y cargas útiles tomados del código real del CMS (mirror con sesión); la alta acepta una placa a la vez. */
export const drivingCertificates: EntityConfig = {
  id: 'licencias-circulacion',
  menuName: 'AllDrivingCertificate',
  title: 'Licencias de circulación',
  description: 'Tarjeta de circulación de cada vehículo y su vencimiento.',
  singular: 'licencia de circulación',
  gender: common.gender,
  privileges: { create: [319], edit: [319], remove: [319] },
  rowId: (r) => str(r, 'vehiId') || str(r, 'id'),
  rowLabel: (r) => str(r, 'vehiIdno'),
  list: { action: 'StandardVehicleTravelAction_loadVehicleTravels', ...common.list },
  columns: [
    col('vehiIdno', 'Placa', 'vehiIdno', { primary: true }),
    col('companyName', 'Empresa'),
    colMap('plateType', 'Color de la placa', COLOR_PLACA),
    col('travelNumber', 'Número de licencia'),
    col('natureOfUse', 'Uso'),
    col('brandModelNumber', 'Modelo'),
    col('engineNumber', 'Motor'),
    colDate('startTime', 'Vigente desde'),
    colDate('endTime', 'Vence'),
    col('reminderDays', 'Días de aviso'),
  ],
  fields: [
    plate(),
    t('travelNumber', 'Número de licencia', 64),
    t('natureOfUse', 'Uso', 64),
    t('brandModelNumber', 'Marca y modelo', 64),
    t('engineNumber', 'Número de motor', 64),
    t('vehicleCode', 'Código VIN', 20),
    ...range(),
    num('carLength', 'Largo (mm)', 9),
    num('carWidth', 'Ancho (mm)', 9),
    num('carHeight', 'Alto (mm)', 9),
    num('totalWeight', 'Peso total (kg)', 9),
    num('uasiTractionMass', 'Masa de tracción (kg)', 9),
    num('approvedNumber', 'Pasajeros aprobados', 9, { integer: true }),
    num('approvedLoad', 'Carga aprobada', 9),
    remark(),
  ],
  find: { action: 'StandardVehicleTravelAction_findVehicelTravel', idParam: 'vehiId', query: { type: 'edit' }, pick: (resp) => (resp.safe ?? {}) as Row },
  save: {
    action: 'StandardVehicleTravelAction_mergeVehicleTravelNew',
    encoding: 'json-field',
    query: async (v, o) => ({ vehiId: o ? str(o, 'vehiId') : await resolveVehicleId(v.vehiIdno) }),
    build: async (v, o, m, i) => ({ ...defaultBuild(drivingCertificates, v, o, m, i), vehiId: o ? o.vehiId : await resolveVehicleId(v.vehiIdno) }),
  },
  check: rangeCheck('de la licencia'),
  remove: { action: 'StandardVehicleTravelAction_deleteVehicelTravel', idParam: 'vehiId' },
}

export const transportCertificates: EntityConfig = {
  id: 'certificados-transporte',
  menuName: 'AllTransportCertificate',
  title: 'Certificados de transporte',
  description: 'Permiso de operación de transporte por vehículo (propio de China).',
  singular: 'certificado de transporte',
  gender: 'm',
  privileges: { create: [318], edit: [318], remove: [318] },
  rowId: (r) => str(r, 'vehiId') || str(r, 'id'),
  rowLabel: (r) => str(r, 'vehiIdno'),
  list: { action: 'StandardVehicleTransportAction_loadVehicleTransports', ...common.list },
  columns: [
    col('vehiIdno', 'Placa', 'vehiIdno', { primary: true }),
    col('companyName', 'Empresa'),
    col('transportNumber', 'Número de certificado'),
    col('businessScope', 'Actividad'),
    col('swipeIssue', 'Autoridad emisora'),
    colDate('startTime', 'Vigente desde'),
    colDate('endTime', 'Vence'),
    col('reminderDays', 'Días de aviso'),
  ],
  fields: [
    plate(),
    t('transportNumber', 'Número de certificado', 64),
    t('businessScope', 'Actividad autorizada', 64),
    t('businessScopeCode', 'Código de actividad', 20),
    t('swipeIssue', 'Autoridad emisora', 20),
    ...range(),
    { name: 'assessmentExpiration', label: 'Vencimiento de la evaluación técnica', type: 'date' },
    remark(),
  ],
  find: { action: 'StandardVehicleTransportAction_findVehicelTransport', idParam: 'vehiId', query: { type: 'edit' }, rowParams: { vehiIdno: 'vehiIdno' }, pick: (resp) => (resp.safe ?? {}) as Row },
  save: {
    action: 'StandardVehicleTransportAction_mergeVehicleTransportNew',
    encoding: 'json-field',
    build: async (v, o, m, i) => ({
      ...defaultBuild(transportCertificates, v, o, m, i),
      vehiId: o ? o.vehiId : await resolveVehicleId(v.vehiIdno),
      ...(o?.id !== undefined ? { id: o.id } : {}),
    }),
  },
  check: rangeCheck('del certificado'),
  remove: { action: 'StandardVehicleTransportAction_deleteVehicelTransport', idParam: 'vehiId' },
}

export const insurances: EntityConfig = {
  id: 'seguros',
  menuName: 'AllSafeInfo',
  title: 'Seguros',
  description: 'Pólizas de seguro por vehículo y su vencimiento.',
  singular: 'póliza',
  gender: 'f',
  privileges: { create: [39], edit: [39], remove: [39] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => `${str(r, 'safeIdno') || 'sin número'} (${str(r, 'vehiIdno')})`,
  list: { action: 'StandardVehicleSafeAction_loadVehicleSafes', ...common.list },
  columns: [
    col('vehiIdno', 'Placa', 'vehiIdno', { primary: true }),
    col('safeCom', 'Aseguradora'),
    col('safeIdno', 'Póliza'),
    col('safeType', 'Tipo'),
    col('policyholderName', 'Tomador'),
    colDate('startTime', 'Vigente desde'),
    colDate('endTime', 'Vence'),
    col('actualPrice', 'Precio'),
    col('count', 'Días de aviso'),
  ],
  fields: [
    plate(),
    t('safeCom', 'Aseguradora', 64, { required: true }),
    t('agent', 'Agente', 32),
    { name: 'telephone', label: 'Teléfono', type: 'phone', maxLength: 20, read: ['telePhone'] },
    t('safeType', 'Tipo de seguro', 20),
    t('safeIdno', 'Número de póliza', 24, { required: true }),
    t('policyholderName', 'Tomador', 20),
    t('beneficiaryName', 'Beneficiario', 20),
    { name: 'startTime', label: 'Vigente desde', type: 'date', required: true },
    { name: 'endTime', label: 'Vigente hasta', type: 'date', required: true },
    num('count', 'Días de aviso antes del vencimiento', 6, { integer: true }),
    num('price', 'Precio', 9),
    num('discount', 'Descuento (%)', 3, { max: 100 }),
    { name: 'safeCondition', label: 'Condiciones', type: 'textarea', maxLength: 128 },
    remark(),
  ],
  find: { action: 'StandardVehicleSafeAction_findVehicelSafe', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.safe ?? {}) as Row },
  save: {
    action: 'StandardVehicleSafeAction_mergeVehicleSafeNew',
    encoding: 'json-field',
    build: async (v, o, m, i) => {
      const base = defaultBuild(insurances, v, o, m, i)
      // Precio real = precio × descuento / 100 (como calcula el formulario original).
      if (v.price !== '' && v.discount !== '') base.actualPrice = (Number(v.price) * Number(v.discount)) / 100
      if (m === 'create') base.vehiIdno = String(v.vehiIdno).trim()
      if (o) base.id = o.id
      return base
    },
  },
  check: rangeCheck('del seguro'),
  remove: { action: 'StandardVehicleSafeAction_deleteVehicelSafe', idParam: 'id' },
}

export const repairs: EntityConfig = {
  id: 'reparaciones',
  menuName: 'AllVehicleRepair',
  title: 'Reparaciones',
  description: 'Mantenimientos y reparaciones realizados a cada vehículo.',
  singular: 'reparación',
  gender: 'f',
  privileges: { create: [321], edit: [321], remove: [321] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => `${str(r, 'repairType') || 'reparación'} (${str(r, 'vehiIdno')})`,
  list: { action: 'StandardVehicleRepairAction_loadVehicleRepairs', query: { type: '1' }, ...common.list },
  columns: [
    col('vehiIdno', 'Placa', 'vehiIdno', { primary: true }),
    col('repairType', 'Tipo'),
    col('repairCompany', 'Taller'),
    colDate('startTime', 'Desde'),
    colDate('endTime', 'Hasta'),
    { key: 'repairFee', header: 'Costo', render: (r) => (typeof r.repairFee === 'number' ? (r.repairFee / 100).toLocaleString('es', { minimumFractionDigits: 2 }) : '—') },
    col('reminderDays', 'Días de aviso'),
  ],
  fields: [
    plate(),
    t('repairType', 'Tipo de reparación', 64, { required: true }),
    t('repairCompany', 'Taller', 64),
    ...range(),
    num('repairFee', 'Costo', 7),
    remark(),
  ],
  find: { action: 'StandardVehicleRepairAction_findVehicelRepair', idParam: 'id', query: { type: 'edit' }, rowParams: { vehiIdno: 'vehiIdno' }, pick: (resp) => (resp.safe ?? {}) as Row },
  toValues: (rec) => {
    const v = recordToValues(rec, repairs.fields)
    v.repairFee = typeof rec.repairFee === 'number' ? String(rec.repairFee / 100) : ''
    return v
  },
  save: {
    action: 'StandardVehicleRepairAction_mergeVehicleRepair',
    encoding: 'json-field',
    query: (_v, o): Record<string, string> => (o ? { id: str(o, 'id') } : {}),
    build: async (v, o, m, i) => {
      const base = defaultBuild(repairs, v, o, m, i)
      // El CMS guarda el costo ×100 como entero.
      if (m === 'create' || v.repairFee !== i?.repairFee) base.repairFee = v.repairFee === '' ? null : Math.round(Number(v.repairFee) * 100)
      base.vehiId = o ? o.vehiId : await resolveVehicleId(v.vehiIdno)
      return base
    },
  },
  check: rangeCheck('de la reparación'),
  remove: { action: 'StandardVehicleRepairAction_deleteVehicelRepair', idParam: 'id' },
}
