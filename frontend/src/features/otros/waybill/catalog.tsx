import { UserFacingError } from '../../gestion/engine/errors'
import { cmsRead, postJsonField } from '../../gestion/engine/transport'
import type { ActionSpec, EntityConfig, Field, FilterSpec, Option, Row } from '../../gestion/engine/types'
import { showDateTime, text } from '../../gestion/engine/values'
import { col, colDateTime, labelOf, opt, str } from '../../gestion/catalog/common'
import { RowDetailDialog } from '../ui/RowDetailDialog'
import { noDispatchRole, noRequestRole, isAdminAccount } from '../access'
import { DepartmentField, LinesField, PHONE_RE, RouteTypeField, type RouteLine } from './RequestFields'
import { WaybillDetail } from './WaybillDetail'


const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = () => iso(new Date())
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000))

/** Período y departamento: los cinco listados de la hoja de ruta comparten estos filtros. */
const common = (): FilterSpec[] => [
  { param: 'beginTime', label: 'Desde', type: 'date', default: daysAgo(30) },
  { param: 'endTime', label: 'Hasta', type: 'date', endOfDay: true, default: today() },
  {
    param: 'department',
    label: 'Departamento',
    type: 'select',
    source: 'departments',
    map: (v) => {
      const [companyId = '', departmentId] = v.split('-')
      const out: Record<string, string> = { companyId }
      if (departmentId) out.departmentId = departmentId
      return out
    },
  },
]

const REQUEST_STATUS: Option[] = [opt(5, 'Todos'), opt(0, 'Aprobación pendiente'), opt(1, 'Aprobada'), opt(2, 'Rechazada'), opt(3, 'Vehículo despachado'), opt(4, 'Completada')]
const REQUEST_ROW_STATUS: Option[] = [opt(0, 'Aprobación pendiente'), opt(1, 'Aprobada'), opt(2, 'Rechazada'), opt(3, 'Vehículo despachado'), opt(4, 'Completada'), opt(99, 'Aprobación final')]
const EXAMINE_ROW_STATUS: Option[] = [opt(0, 'Pendiente'), opt(2, 'Error de aprobación'), opt(99, 'Aprobación final')]
const DYNAMIC_STATUS: Option[] = [opt(6, 'Todos'), opt(0, 'Aprobación pendiente'), opt(1, 'Sin despachar'), opt(2, 'No aprobada'), opt(3, 'Despachada'), opt(4, 'Completada'), opt(5, 'Anulada')]

const examineStatus = (r: Row) => (EXAMINE_ROW_STATUS.find((o) => o.value === String(r.stu))?.label ?? 'Aprobada')

// --- Solicitud de vehículo -------------------------------------------------

const requestFields: Field[] = [
  { name: 'department', label: 'Departamento', type: 'custom', required: true, render: (c) => <DepartmentField {...c} /> },
  { name: 'wi', label: 'Tipo de ruta', type: 'custom', required: true, render: (c) => <RouteTypeField {...c} /> },
  { name: 'up', label: 'Responsable del uso', type: 'text', maxLength: 40, required: true },
  { name: 'pn', label: 'Teléfono de contacto', type: 'text', maxLength: 40, required: true, hint: 'Varios números, separados por punto y coma.', validate: (v) => (String(v ?? '').split(';').every((p) => PHONE_RE.test(p.trim())) ? undefined : 'El teléfono no tiene un formato válido.') },
  { name: 'ul', label: 'Lugar de recogida', type: 'text', maxLength: 40 },
  { name: 'pg', label: 'Pasajero o responsable', type: 'text', maxLength: 40 },
  { name: 'tal', label: 'Número de pasajeros', type: 'number', integer: true, min: 0, max: 99 },
  { name: 'rs', label: 'Motivo del uso', type: 'textarea', maxLength: 120, required: true },
  { name: 'lines', label: 'Itinerario (opcional)', type: 'custom', wide: true, default: [], render: (c) => <LinesField {...c} /> },
]

function checkLines(values: Row): Partial<Record<string, string>> {
  const lines = (Array.isArray(values.lines) ? values.lines : []) as RouteLine[]
  if (lines.length === 0) return {}
  if (lines.length < 2) return { lines: 'El itinerario necesita al menos dos puntos: salida y llegada.' }
  if (lines.some((l) => !l.place.trim() || !l.date)) return { lines: 'Completa el lugar y la hora de cada punto, o quita los vacíos.' }
  return {}
}

export const applyForUseCar: EntityConfig = {
  id: 'solicitud-vehiculo',
  menuName: 'ApplyForUseCar',
  title: 'Solicitud de vehículo',
  description: 'Pide un vehículo; la solicitud pasa por la aprobación del departamento y luego se despacha.',
  singular: 'solicitud de vehículo',
  gender: 'f',
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'an') || str(r, 'id'),
  list: {
    action: 'StandardWaybillAction_loadWayBills',
    searchParam: 'name',
    searchPlaceholder: 'Número, código o responsable',
    filters: [...common(), { param: 'status', label: 'Estado', type: 'select', options: REQUEST_STATUS, default: '5' }],
  },
  columns: [
    col('an', 'Solicitud', 'an', { primary: true }),
    col('wn', 'Tipo de ruta'),
    colDateTime('fd', 'Fecha'),
    col('anm', 'Solicitante'),
    col('up', 'Responsable'),
    col('rs', 'Motivo'),
    col('cn', 'Unidad'),
    { key: 'st', header: 'Estado', render: (r) => labelOf(REQUEST_ROW_STATUS, r.st) },
    col('mnm', 'Siguiente aprobador'),
    col('snm', 'Despachador'),
  ],
  fields: requestFields,
  noEdit: true,
  hideCreateFor: noRequestRole,
  hideRemoveFor: noRequestRole,
  detail: {
    label: 'Ver',
    render: (row, close) => (
      <WaybillDetail title={`Solicitud ${str(row, 'an')}`} queryKey={['apply', str(row, 'id')]} load={() => cmsRead<Row>('StandardWaybillAction_getWayBillInfo', { id: str(row, 'id') })} onClose={close} />
    ),
  },
  save: {
    action: 'StandardWaybillAction_saveOrUpdate',
    encoding: 'json-field',
    query: () => ({ type: 'add' }),
    build: async (v) => {
      const dep = String(v.department)
      const di = dep.split('-')[1] ?? ''
      // El número de solicitud y la hora oficial los asigna el servidor al pedir los tipos de ruta (igual que applyForm.js).
      const info = await cmsRead<Row>('StandardDepAction_getWayBillType', { id: dep })
      const when = Number(info.appTime)
      const lines = ((Array.isArray(v.lines) ? v.lines : []) as RouteLine[]).map((l, i, all) => ({ pl: l.place.trim(), dt: new Date(l.date).toISOString(), st: i === 0 ? 0 : i === all.length - 1 ? 2 : 1 }))
      return {
        an: info.uuid,
        di,
        fd: new Date(Number.isFinite(when) && when > 0 ? when : Date.now()).toISOString(),
        wi: String(v.wi),
        up: String(v.up).trim(),
        pn: String(v.pn).trim(),
        ul: String(v.ul ?? '').trim(),
        pg: String(v.pg ?? '').trim(),
        rs: String(v.rs).trim(),
        tal: String(v.tal ?? ''),
        ld: lines,
      }
    },
  },
  check: checkLines,
  remove: { action: 'StandardWaybillAction_delWayBillInfo', idParam: 'id', method: 'GET' },
  removeNote: 'También se pierde su historial de aprobación.',
  emptyHint: 'No hay solicitudes en este período. Usa «Nueva solicitud de vehículo» para crear una.',
  notes: 'Alta sin adjunto: el archivo opcional del CMS se sube desde CMSV6.',
}

// --- Aprobación de hoja de ruta -------------------------------------------

/** Paso de aprobación que le toca a la persona (`sr == 1` y pendiente), según `approvalInfo.js`. */
async function pendingStep(row: Row): Promise<Row> {
  const r = await cmsRead<Row>('StandardApprovalAction_findApprovalInfo', { id: str(row, 'id') })
  const steps = (Array.isArray(r.approval) ? r.approval : []) as Row[]
  const mine = steps.find((s) => Number(s.stu) === 0 && Number(s.sr) === 1)
  if (!mine) throw new UserFacingError('Ya no tienes un paso de aprobación pendiente en esta solicitud. Actualiza la lista.')
  return mine
}

function decide(status: '1' | '2'): ActionSpec['run'] {
  return async (rows, values) => {
    const row = rows[0] as Row
    const step = await pendingStep(row)
    await postJsonField('StandardApprovalAction_saveApprovalInfo', {
      id: step.id,
      status,
      desc: String(values.desc ?? '').trim(),
      appNum: str(row, 'num'),
      userId: row.uid,
      show: 1,
    })
  }
}

const pendingRow = (r: Row) => Number(r.stu) === 0

export const examine: EntityConfig = {
  id: 'aprobacion-hoja-ruta',
  menuName: 'Examine',
  title: 'Aprobación de hoja de ruta',
  description: 'Solicitudes de vehículo que esperan tu decisión.',
  singular: 'solicitud',
  gender: 'f',
  readOnly: true,
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'num') || str(r, 'id'),
  list: {
    action: 'StandardApprovalAction_loadApprovalInfos',
    searchParam: 'name',
    searchPlaceholder: 'Número, código o responsable',
    filters: [...common(), { param: 'status', label: 'Estado', type: 'select', options: [opt('', 'Todas'), opt(0, 'Pendientes'), opt(1, 'Aprobación final')], default: '' }],
  },
  columns: [
    col('num', 'Solicitud', 'num', { primary: true }),
    col('atp', 'Tipo'),
    { key: 'tm', header: 'Fecha', render: (r) => showDateTime(r.time) },
    col('anm', 'Solicitante'),
    col('up', 'Responsable'),
    col('rs', 'Motivo'),
    { key: 'stu', header: 'Estado', render: examineStatus },
  ],
  fields: [],
  detail: {
    label: 'Ver historial',
    render: (row, close) => (
      <WaybillDetail title={`Solicitud ${str(row, 'num')}`} queryKey={['examine', str(row, 'id')]} load={() => cmsRead<Row>('StandardApprovalAction_findApprovalInfo', { id: str(row, 'id') })} onClose={close} />
    ),
  },
  rowActions: [
    {
      id: 'approve',
      label: 'Aprobar',
      visible: pendingRow,
      hideFor: isAdminAccount,
      success: (n) => `Aprobaste la solicitud «${n}».`,
      fields: [{ name: 'desc', label: 'Observación (opcional)', type: 'textarea', maxLength: 256 }],
      run: decide('1'),
    },
    {
      id: 'reject',
      label: 'Rechazar',
      danger: true,
      visible: pendingRow,
      hideFor: isAdminAccount,
      success: (n) => `Rechazaste la solicitud «${n}».`,
      fields: [{ name: 'desc', label: 'Motivo del rechazo', type: 'textarea', maxLength: 256, required: true, hint: 'Lo verá quien hizo la solicitud.' }],
      run: decide('2'),
    },
  ],
  emptyHint: 'No tienes solicitudes por aprobar en este período.',
  notes: 'Solo puede decidir quien tiene el paso pendiente; el CMS lo verifica al guardar.',
}

// --- Programación del vehículo ---------------------------------------------

const typed = (word: string): Field => ({
  name: 'word',
  label: `Para confirmar, escribe ${word}`,
  type: 'text',
  required: true,
  validate: (v) => (String(v ?? '').trim().toLowerCase() === word.toLowerCase() ? undefined : `Escribe ${word} tal como aparece.`),
})

const openDispatch = (r: Row) => Number(r.zt) === 0

export const allotCar: EntityConfig = {
  id: 'programacion-vehiculo',
  menuName: 'AllotCar',
  title: 'Programación del vehículo',
  description: 'Despachos de vehículo: complétalos al terminar o anúlalos.',
  singular: 'despacho',
  gender: 'm',
  readOnly: true,
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'sn') || str(r, 'id'),
  list: {
    action: 'StandardSendCarAction_loadSendForm',
    searchParam: 'name',
    searchPlaceholder: 'Despacho, placa o conductor',
    filters: [...common(), { param: 'status', label: 'Estado', type: 'select', options: [opt(3, 'Todos'), opt(0, 'Sin terminar'), opt(1, 'Completado')], default: '3' }],
  },
  columns: [
    col('sn', 'Despacho', 'sn', { primary: true }),
    col('wn', 'Tipo de ruta'),
    col('vn', 'Placa'),
    col('dn', 'Conductor'),
    { key: 'ut', header: 'Hora de uso', render: (r) => showDateTime(r.ut) },
    col('rp', 'Recogida'),
    col('qd', 'Inicio'),
    col('zd', 'Fin'),
    col('sp', 'Despachador'),
    col('cn', 'Unidad'),
  ],
  fields: [],
  detail: {
    label: 'Ver',
    render: (row, close) => (
      <RowDetailDialog
        title={`Despacho ${str(row, 'sn')}`}
        onClose={close}
        items={[
          { label: 'Despacho', value: text(row.sn) },
          { label: 'Código de aprobación', value: text(row.ids) },
          { label: 'Tipo de ruta', value: text(row.wn) },
          { label: 'Solicitante', value: text(row.anm) },
          { label: 'Responsable', value: text(row.up) },
          { label: 'Teléfono', value: text(row.linkPhone) },
          { label: 'Hora de uso', value: showDateTime(row.ut) },
          { label: 'Lugar de recogida', value: text(row.rp) },
          { label: 'Inicio', value: text(row.qd) },
          { label: 'Fin', value: text(row.zd) },
          { label: 'Placa', value: text(row.vn) },
          { label: 'Conductor', value: text(row.dn) },
          { label: 'Hora de despacho', value: showDateTime(row.st) },
          { label: 'Despachador', value: text(row.sp) },
          { label: 'Unidad', value: text(row.cn) },
          { label: 'Información adicional', value: text(row.rk) },
        ]}
      />
    ),
  },
  rowActions: [
    {
      id: 'complete',
      label: 'Completar',
      visible: openDispatch,
      hideFor: noDispatchRole,
      success: (n) => `El despacho «${n}» quedó completado.`,
      fields: [typed('COMPLETAR')],
      run: async (rows) => void (await cmsRead('StandardSendCarAction_changeStatus', { id: str(rows[0] as Row, 'id') })),
    },
    {
      id: 'void',
      label: 'Anular',
      danger: true,
      visible: openDispatch,
      hideFor: noDispatchRole,
      success: (n) => `El despacho «${n}» quedó anulado.`,
      fields: [typed('ANULAR')],
      run: async (rows) => void (await cmsRead('StandardSendCarAction_changeStatus', { type: '1', id: str(rows[0] as Row, 'id') })),
    },
  ],
  emptyHint: 'No hay despachos en este período.',
  notes: 'La creación de despachos (elegir solicitudes, vehículo, conductor e itinerario) todavía se hace en CMSV6.',
}

// --- Dinámica de vehículos --------------------------------------------------

function dynamicStatus(r: Row): string {
  switch (Number(r.st)) {
    case 3:
      return 'Despachada'
    case 4:
      return 'Completada'
    case 2:
      return 'No aprobada'
    case 1:
      return 'Sin despachar'
    case 5:
      return 'Anulada'
    default:
      return 'Aprobación pendiente'
  }
}

export const vehicleDynamic: EntityConfig = {
  id: 'dinamica-vehiculos',
  menuName: 'VehicleDynamic',
  title: 'Dinámica de vehículos',
  description: 'Seguimiento de las misiones; se actualiza sola cada 30 segundos.',
  singular: 'misión',
  gender: 'f',
  readOnly: true,
  rowId: (r) => `${str(r, 'id')}-${str(r, 'vn')}-${str(r, 'an')}`,
  rowLabel: (r) => str(r, 'vn') || str(r, 'an'),
  list: {
    action: 'StandardVehicleDynamicAction_loadVehicleDynamic',
    refreshMs: 30_000,
    searchParam: 'name',
    searchPlaceholder: 'Placa o solicitud',
    filters: [...common(), { param: 'status', label: 'Estado', type: 'select', options: DYNAMIC_STATUS, default: '6' }],
  },
  columns: [
    col('vn', 'Placa', 'vn', { primary: true }),
    { key: 'vehiStatus', header: 'Estado', render: dynamicStatus },
    col('cn', 'Unidad'),
    col('task', 'Misión'),
    col('wn', 'Tipo de ruta'),
    { key: 'dr', header: 'Conductor', render: (r) => (r.dr ? `${String(r.dr)}${r.ph ? ` (${String(r.ph)})` : ''}` : '—') },
    { key: 'pg', header: 'Pasajeros', render: (r) => (r.pg || r.tal ? `${text(r.tal)}: ${text(r.pg)}` : '—') },
    { key: 'progress', header: 'Avance', render: (r) => (r.vhst && (r.vhst as Row).ct != null ? `${String((r.vhst as Row).ct)} marcaciones` : '—') },
    { key: 'finalTime', header: 'Última marcación', render: (r) => showDateTime(r.finalTime) },
  ],
  fields: [],
  emptyHint: 'No hay misiones en este período.',
  notes: 'Las posiciones (última marcación y GPS) no se geocodifican todavía.',
}

export const waybillCatalogs: EntityConfig[] = [applyForUseCar, examine, allotCar, vehicleDynamic]
