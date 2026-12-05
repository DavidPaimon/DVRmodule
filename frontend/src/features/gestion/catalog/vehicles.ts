import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row } from '../engine/types'
import { getPath } from '../engine/values'
import { COLOR_PLACA, ESTADO_VEHICULO, FILTRO_ESTADO_VEHICULO, TIPO_VEHICULO, col, colDate, colMap, passwordAction, str } from './common'

const num = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'number', ...extra })
const txt = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })

const fields: Field[] = [
  // Información básica
  { ...txt('vehiIDNO', 'Placa', 20, { required: true, noSpaces: true, section: 'Datos del vehículo' }) },
  { name: 'plateType', label: 'Color de la placa', type: 'select', options: COLOR_PLACA, required: true, asNumber: true, default: '2', section: 'Datos del vehículo' },
  { name: 'company.id', label: 'Empresa', type: 'company', required: true, section: 'Datos del vehículo' },
  { name: 'vehicleType', label: 'Tipo de vehículo', type: 'select', options: TIPO_VEHICULO, required: true, asNumber: true, default: '0', section: 'Datos del vehículo' },
  { name: 'status', label: 'Estado de uso', type: 'select', options: ESTADO_VEHICULO, required: true, asNumber: true, default: '0', section: 'Datos del vehículo' },
  txt('vehiBand', 'Marca', 32, { section: 'Datos del vehículo' }),
  txt('vehicleModel', 'Modelo', 20, { section: 'Datos del vehículo' }),
  txt('vehiColor', 'Color del vehículo', 10, { section: 'Datos del vehículo' }),
  txt('frameNum', 'Número de bastidor', 20, { section: 'Datos del vehículo' }),
  txt('engineNum', 'Número de motor', 15, { section: 'Datos del vehículo' }),
  txt('abbr', 'Nombre corto', 32, { section: 'Datos del vehículo' }),
  txt('agent', 'Agente', 20, { section: 'Datos del vehículo' }),
  // Servicio y límites
  { name: 'payBegin', label: 'Inicio del servicio', type: 'date', required: true, section: 'Servicio y límites' },
  { name: 'payEnd', label: 'Fin del servicio', type: 'date', section: 'Servicio y límites', hint: 'Debe ser posterior al inicio.' },
  num('speedLimit', 'Límite de velocidad (km/h)', { required: true, integer: true, min: 0, max: 300, default: '0', maxLength: 20, section: 'Servicio y límites', hint: 'De 0 a 300.' }),
  num('gpsRetentionDay', 'Días que se conserva la posición', { required: true, integer: true, min: 0, max: 9999, default: '0', section: 'Servicio y límites' }),
  num('mileCoefficient', 'Factor de kilometraje (%)', { min: 0, max: 999999999, section: 'Servicio y límites' }),
  { name: 'allowLogin', label: 'Permitir iniciar sesión con la placa', type: 'checkbox', asNumber: true, section: 'Servicio y límites' },
  // Dispositivo (solo al crear)
  txt('dev1.devIDNO', 'ID del dispositivo', 20, { required: 'create', noSpaces: true, only: 'create', section: 'Dispositivo', hint: 'Debe existir en Dispositivos o se crea junto con el vehículo.' }),
  { name: 'dev1.devType', label: 'Tipo de dispositivo', type: 'select', options: [{ value: '7', label: 'Video' }, { value: '5', label: 'Posicionamiento' }], default: '7', only: 'create', section: 'Dispositivo' },
  { name: 'dev1.chnCount', label: 'Canales de video', type: 'number', integer: true, min: 1, max: 16, default: '4', only: 'create', section: 'Dispositivo', hint: 'Un dispositivo de video necesita al menos un canal.' },
  txt('dev1.simCard', 'Número de SIM', 20, { only: 'create', noSpaces: true, section: 'Dispositivo' }),
  // Contacto y registro
  txt('linkPeople', 'Persona de contacto', 40, { advanced: true, section: 'Contacto' }),
  txt('linkPhone', 'Teléfono de contacto', 40, { advanced: true }),
  txt('vehicleOwner', 'Propietario', 32, { advanced: true }),
  txt('vehicleNumber', 'Número de vehículo', 64, { advanced: true }),
  txt('vehicleRegistrationNumber', 'Número de matrícula', 64, { advanced: true }),
  { name: 'datePurchase', label: 'Fecha de compra', type: 'date', advanced: true },
  { name: 'dateProduct', label: 'Fecha de fabricación', type: 'date', advanced: true },
  num('carPrice', 'Precio', { advanced: true, maxLength: 10 }),
  txt('vehicleManufacturer', 'Fabricante', 20, { advanced: true }),
  txt('vehicleGrade', 'Categoría', 20, { advanced: true }),
  txt('vehiUse', 'Uso', 20, { advanced: true }),
  txt('area', 'Zona', 20, { advanced: true }),
  txt('code', 'Licencia de negocio', 20, { advanced: true }),
  txt('legal', 'Representante legal', 20, { advanced: true }),
  txt('legalPhone', 'Teléfono del representante', 20, { advanced: true }),
  txt('legalAddress', 'Dirección del representante', 60, { advanced: true }),
  // Ficha técnica
  num('totalWeight', 'Peso total (kg)', { advanced: true, maxLength: 9 }),
  num('approvedLoad', 'Carga aprobada', { advanced: true, maxLength: 10, min: 0 }),
  num('approvedNumber', 'Pasajeros aprobados', { advanced: true, integer: true, maxLength: 3, min: 0 }),
  txt('engineModel', 'Modelo del motor', 20, { advanced: true }),
  num('axesNumber', 'Número de ejes', { advanced: true, integer: true, maxLength: 9, min: 0 }),
  num('longOutlineDimensions', 'Largo exterior (mm)', { advanced: true, maxLength: 9 }),
  num('wideOutlineDimensions', 'Ancho exterior (mm)', { advanced: true, maxLength: 9 }),
  num('highOutlineDimensions', 'Alto exterior (mm)', { advanced: true, maxLength: 9 }),
  { name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 500, advanced: true },
]

export const vehicles: EntityConfig = {
  id: 'vehiculos',
  menuName: 'AllVehicleInfo',
  title: 'Vehículos',
  description: 'Altas, ediciones y baja de vehículos con su dispositivo.',
  singular: 'vehículo',
  gender: 'm',
  privileges: { create: [47], edit: [48, 140], remove: [49] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'vid') || str(r, 'vehiIDNO'),
  list: {
    action: 'StandardVehicleAction_loadVehicles',
    query: { type: '1', vehicleManager: 'true' },
    rp: 15,
    searchParam: 'name',
    searchPlaceholder: 'Placa, ID de dispositivo, SIM…',
    filters: [
      { param: 'status', label: 'Estado', type: 'select', options: FILTRO_ESTADO_VEHICULO, default: '4' },
      {
        param: 'types',
        label: 'Buscar por',
        type: 'select',
        default: '0',
        options: [
          { value: '0', label: 'Todo' }, { value: '1', label: 'Placa' }, { value: '2', label: 'ID de dispositivo' }, { value: '3', label: 'Empresa' }, { value: '4', label: 'Marca' },
          { value: '5', label: 'Modelo' }, { value: '9', label: 'SIM' }, { value: '10', label: 'Flota' }, { value: '11', label: 'Bastidor' }, { value: '12', label: 'Motor' },
        ],
      },
    ],
  },
  columns: [
    col('vid', 'Placa', 'vid', { primary: true }),
    { key: 'com', header: 'Empresa', render: (r) => str(r, 'com.level') === '2' ? str(r, 'com.companyName') || str(r, 'com.name') : str(r, 'com.name') || '—' },
    colMap('vehicleType', 'Tipo', TIPO_VEHICULO),
    { key: 'dev', header: 'Dispositivo', render: (r) => str((getPath(r, 'devList') as Row[] | undefined)?.[0] ?? {}, 'name') || '—' },
    { key: 'stu', header: 'Estado', render: (r) => `${ESTADO_VEHICULO.find((o) => o.value === str(r, 'stu'))?.label ?? '—'} · ${r.ol === 1 ? 'En línea' : 'Fuera de línea'}` },
    colDate('itm', 'Instalación'),
  ],
  fields,
  find: { action: 'StandardVehicleAction_findVehicle', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.vehicle ?? {}) as Row },
  save: {
    action: 'StandardVehicleAction_mergeVehicleNew',
    encoding: 'json-field',
    // El CMS manda siempre este parámetro; solo trae valor al restaurar un vehículo borrado (VehicleInfoNew.js:4327, 5075).
    query: () => ({ vehicleRestoreVehicId: '' }),
    // Estructura de `relations` tomada del formulario original (VehicleInfoNew.js); verificada contra VehicleInfoNew.js:4548-4735 (device, chnAttr/ioInAttr/ioOutAttr/tempAttr y `module` = máscara de módulos; bit 0 = video). Sin comprobar contra un alta real (solo mocks).
    build: (values, original, mode, initial) => {
      const base = defaultBuild(vehicles, values, original, mode, initial)
      const dev = base.dev1 as Row | undefined
      delete base.dev1
      if (mode === 'create' && dev?.devIDNO) {
        const video = Number(dev.devType) === 7
        const channels = video ? Math.max(1, Number(dev.chnCount) || 1) : 0
        const attr = Array.from({ length: channels }, (_, i) => i + 1)
        base.chnCount = channels
        base.chnName = attr.map((n) => `CH${n}`).join(',')
        base.ioInCount = 0
        base.ioOutCount = 0
        base.tempCount = 0
        base.relations = [
          {
            id: '',
            device: { devIDNO: dev.devIDNO, serialID: '', model: '', actualCardNumber: '', devType: video ? 7 : 5, ifMainDefense: 0, ...(dev.simCard ? { simInfo: { cardNum: dev.simCard } } : {}) },
            chnAttr: attr.join(','),
            ioInAttr: '',
            ioOutAttr: '',
            tempAttr: '',
            module: video ? 1 : 0,
          },
        ]
      }
      return base
    },
  },
  remove: {
    action: 'StandardVehicleAction_deleteVehicle',
    idParam: 'id',
    // El CMS pregunta si borrar también los dispositivos; aquí se conservan (deldev=2) y se avisa en la confirmación.
    extra: { deldev: '2' },
    batch: { action: 'StandardVehicleAction_deleteVehicles', idsParam: 'ids', extra: { deldev: '2' } },
  },
  check: (v) => {
    const out: Record<string, string> = {}
    if (v.payBegin && v.payEnd && String(v.payEnd) < String(v.payBegin)) out.payEnd = 'El fin del servicio no puede ser anterior al inicio.'
    return out
  },
  rowActions: [passwordAction({ type: 'vehi', idOf: (r) => str(r, 'id'), subject: 'el vehículo' })],
  removeNote: 'Sus dispositivos se conservan y quedan sin instalar.',
}
