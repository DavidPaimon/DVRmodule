import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row } from '../engine/types'
import { INSTALL_OPTIONS, TIPO_DISPOSITIVO, col, colMap, passwordAction, str } from './common'

const txt = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })

const fields: Field[] = [
  txt('devIDNO', 'ID del dispositivo', 20, { required: true, noSpaces: true, createOnly: true, section: 'Datos del dispositivo' }),
  { name: 'company.id', label: 'Empresa', type: 'company', required: true, section: 'Datos del dispositivo' },
  { name: 'devType', label: 'Tipo de dispositivo', type: 'select', options: TIPO_DISPOSITIVO, required: true, default: '7', section: 'Datos del dispositivo' },
  txt('simInfo.cardNum', 'Número de SIM', 20, { noSpaces: true, section: 'Datos del dispositivo', hint: 'La SIM debe estar registrada en Tarjetas SIM.' }),
  txt('serialID', 'Número de serie', 40, { section: 'Datos del dispositivo' }),
  txt('brand', 'Marca', 20, { section: 'Datos del dispositivo' }),
  txt('model', 'Modelo', 20, { section: 'Datos del dispositivo' }),
  txt('actualCardNumber', 'Número de tarjeta real', 64, { section: 'Datos del dispositivo' }),
  txt('softwareVer', 'Versión de software', 20, { section: 'Datos del dispositivo' }),
  txt('hardwareVer', 'Versión de hardware', 20, { section: 'Datos del dispositivo' }),
  txt('loginAccount', 'Usuario de acceso', 20, { advanced: true }),
  { name: 'loginPwd', label: 'Contraseña de acceso', type: 'password', maxLength: 20, advanced: true },
  txt('gbCode', 'Código GB', 20, { advanced: true, pattern: /^\d{20}$/, patternMessage: 'El código GB tiene 20 dígitos.' }),
  txt('imeiCode', 'IMEI', 20, { advanced: true }),
  txt('macAddress', 'Dirección MAC', 20, { advanced: true, pattern: /^[A-Fa-f\d]{2}(:[A-Fa-f\d]{2}){5}$/, patternMessage: 'La MAC tiene el formato AA:BB:CC:DD:EE:FF.' }),
  txt('installationPlace', 'Lugar de instalación', 20, { advanced: true }),
  txt('transportEnterprise', 'Empresa de transporte', 20, { advanced: true }),
  txt('serverAddress', 'Dirección del servidor', 20, { advanced: true }),
  { name: 'serverPort', label: 'Puerto del servidor', type: 'number', integer: true, min: 0, max: 65535, advanced: true },
  { name: 'cameraNumber', label: 'Número de cámaras', type: 'number', integer: true, min: 0, max: 99999, advanced: true },
  { name: 'pickupNumber', label: 'Número de micrófonos', type: 'number', integer: true, min: 0, max: 99999, advanced: true },
  { name: 'provinceId', label: 'Código de provincia', type: 'number', integer: true, advanced: true },
  { name: 'cityId', label: 'Código de ciudad', type: 'number', integer: true, advanced: true },
  txt('manufacturerId', 'Código del fabricante', 20, { advanced: true }),
  { name: 'productionDate', label: 'Fecha de producción', type: 'date', advanced: true },
  { name: 'inspectionDate', label: 'Fecha de inspección', type: 'date', advanced: true },
  txt('inspectionStandard', 'Norma de inspección', 20, { advanced: true }),
  { name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 200, advanced: true },
]

export const devices: EntityConfig = {
  id: 'dispositivos',
  menuName: 'AllDeviceInfo',
  title: 'Dispositivos',
  description: 'Inventario de equipos de video y posicionamiento.',
  singular: 'dispositivo',
  gender: 'm',
  privileges: { create: [47], edit: [48, 140], remove: [49] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'devIDNO'),
  list: {
    action: 'StandardDeviceAction_loadDevices',
    query: { type: '1', deviceManager: 'true' },
    searchParam: 'devIDNO',
    searchPlaceholder: 'Texto a buscar',
    filters: [
      { param: 'install', label: 'Instalación', type: 'select', default: '2', options: [{ value: '2', label: 'Todos' }, ...INSTALL_OPTIONS] },
      { param: 'devType', label: 'Tipo', type: 'select', default: '2', options: [{ value: '2', label: 'Todos' }, { value: '7', label: 'Video' }, { value: '5', label: 'Posicionamiento' }] },
      {
        param: 'searchType',
        label: 'Buscar por',
        type: 'select',
        default: '0',
        options: [
          { value: '0', label: 'Todo' }, { value: '1', label: 'Placa' }, { value: '2', label: 'ID' }, { value: '3', label: 'Fabricante' }, { value: '4', label: 'Marca' }, { value: '5', label: 'Modelo' },
          { value: '6', label: 'Serie' }, { value: '12', label: 'Teléfono' }, { value: '13', label: 'Empresa' },
        ],
      },
    ],
  },
  columns: [
    col('devIDNO', 'ID', 'devIDNO', { primary: true }),
    { key: 'devType', header: 'Tipo', render: (r) => (r.ifMainDefense === 1 ? 'Video con defensa principal' : (TIPO_DISPOSITIVO.find((o) => o.value === str(r, 'devType'))?.label ?? '—')) },
    colMap('install', 'Instalación', INSTALL_OPTIONS),
    col('vehiIdno', 'Vehículo'),
    col('simInfo', 'SIM'),
  ],
  fields,
  find: { action: 'StandardDeviceAction_findDevice', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.device ?? {}) as Row },
  save: {
    action: 'StandardDeviceAction_mergeDeviceNew',
    encoding: 'json-field',
    build: (values, original, mode, initial) => {
      const base = defaultBuild(devices, values, original, mode, initial)
      if (String(values.devType) === '-7') {
        base.devType = 7
        base.ifMainDefense = 1
      } else if (typeof base.devType !== 'undefined') {
        base.devType = Number(base.devType)
      }
      // La SIM va como objeto {cardNum}; vacía = sin SIM.
      if (!(base.simInfo as Row | undefined)?.cardNum) base.simInfo = null
      return base
    },
  },
  remove: {
    action: 'StandardDeviceAction_deleteDevice',
    idParam: 'id',
    batch: { action: 'StandardDeviceAction_deleteDevice', idsParam: 'id', extra: { batch: '1' } },
    blockedReason: (r) => (r.install === 1 ? 'Está instalado en un vehículo. Quítalo del vehículo antes de borrarlo.' : undefined),
  },
  rowActions: [passwordAction({ type: 'dev', idOf: (r) => str(r, 'id'), subject: 'el dispositivo' })],
  check: (v) => (v.loginPwd && !String(v.loginAccount ?? '').trim() ? { loginAccount: 'Si hay contraseña de acceso, escribe también el usuario.' } : {}),
  notes: 'Campos y claves verificados contra DeviceInfoNew.js (1415-1700). El canal, las opciones avanzadas y el rango de IDs no se editan aquí.',
}
