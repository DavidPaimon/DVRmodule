import type { CmsParams } from '../../../shared/api/cms'
import type { Row } from '../api'
import { ACTIONS } from '../api'
import { alarmName, EVIDENCE_CATEGORY, codesOfGroup, typeParam } from '../alarmTypes'
import type { ColumnDef, FilterDef, ListConfig } from '../engine/types'
import { APPEAL_STATUS, handleText, num, speedText, str, wayLabel } from '../rules'
import { formatDateTime } from '../../../shared/lib/datetime'
import { BarBlock } from './ChartBlocks'
import { appealStatusCell, dash, durationText, handleStatusCell, levelText, startTime, typeText } from './cells'
import { AppealInfo } from '../flows/AppealDialogs'
import { MediaPreview, Thumb, TicketAlarms } from './details'

const plateFilter: FilterDef = { kind: 'text', key: 'vehiIdnos', label: 'Placas', placeholder: 'Vacío = todas; varias separadas por coma', emptyValue: '*' }
const handleFilter: FilterDef = {
  kind: 'select',
  key: 'handleStatus',
  label: 'Estado de manejo',
  options: [
    { value: '2', label: 'Todas' },
    { value: '0', label: 'Sin procesar' },
    { value: '1', label: 'Procesadas' },
  ],
}
const levelFilter: FilterDef = {
  kind: 'select',
  key: 'status',
  label: 'Nivel',
  options: [
    { value: '0', label: 'Todos los niveles' },
    { value: '1', label: 'Nivel 1' },
    { value: '2', label: 'Nivel 2' },
  ],
}

const col = (key: string, header: string, render: (r: Row) => React.ReactNode, o: Partial<ColumnDef> = {}): ColumnDef => ({ key, header, render, ...o })

const plate = col('plate', 'Placa', (r) => dash(r.vehiIdno), { primary: true, priority: true })
const type = col('type', 'Tipo de alarma', typeText, { priority: true })
const level = col('level', 'Nivel', levelText)
const driver = col('driver', 'Conductor', (r) => dash(r.driverInfo))
const company = col('company', 'Empresa', (r) => dash(r.companyName))
const start = col('start', 'Inicio', startTime, { priority: true })
const duration = col('duration', 'Duración', (r) => durationText(r.timeLength))
const speed = col('speed', 'Velocidad', (r) => speedText(r.startSpeed))
const position = col('position', 'Posición', (r) => dash(r.startPosition))
const attachments = col('img', 'Adjuntos', (r) => dash(r.imgInfo))
const status = col('status', 'Estado', handleStatusCell, { priority: true })
const handled = [
  col('user', 'Manejada por', (r) => dash(r.handleuser)),
  col('way', 'Método', (r) => dash(wayLabel(r.handleWay))),
  col('content', 'Contenido', (r) => dash(handleText(r))),
  col('htime', 'Fecha de manejo', (r) => formatDateTime(r.handleTime)),
]

const guidKey = (r: Row) => str(r, 'guid') || str(r, 'id')
const plateTitle = (r: Row) => `${str(r, 'vehiIdno')} · ${typeText(r)}`

const alarmColumns = [plate, type, level, start, driver, company, duration, speed, position, attachments, status, ...handled]
const alarmFilters: FilterDef[] = [{ kind: 'dates' }, plateFilter, { kind: 'alarmGroup' }, handleFilter, levelFilter]

const alarmBase: Pick<ListConfig, 'action' | 'filters' | 'columns' | 'rowKey' | 'rowTitle'> = {
  action: ACTIONS.alarmList,
  filters: alarmFilters,
  columns: alarmColumns,
  rowKey: guidKey,
  rowTitle: plateTitle,
}

const approvalFilter: FilterDef = {
  kind: 'select',
  key: 'approvalStatus',
  label: 'Estado de la apelación',
  options: [{ value: '0', label: 'Todas' }, ...[2, 4, 1, 3, 5].map((k) => ({ value: String(k), label: APPEAL_STATUS[k] ?? '' }))],
}
const appealColumns = [
  plate,
  type,
  col('appealStatus', 'Apelación', appealStatusCell, { priority: true }),
  col('appealTime', 'Apelada el', (r) => formatDateTime(r.newAppealTime), { priority: true }),
  col('auditor', 'Revisor', (r) => dash(r.newAuditUserName)),
  col('auditTime', 'Revisada el', (r) => formatDateTime(r.newAuditTime)),
  start,
  driver,
  company,
]
const appealFilters: FilterDef[] = [{ kind: 'dates', preset: 'week' }, plateFilter, { kind: 'alarmGroup' }, approvalFilter]

function evidenceConfig(name: string): ListConfig {
  const meta = EVIDENCE_CATEGORY[name] as { title: string; groups: Parameters<typeof codesOfGroup>[0][] }
  const codes = meta.groups.flatMap((g) => codesOfGroup(g))
  const identity = meta.groups.includes('identity')
  return {
    ...alarmBase,
    id: name,
    title: meta.title,
    description: 'Fotos y videos que el equipo subió con cada alarma de esta categoría.',
    fixedParams: { type: typeParam(codes), isTicket: 'Y' },
    filters: [{ kind: 'dates' }, plateFilter, handleFilter, levelFilter],
    rowActions: identity ? ['evidence', 'identResult'] : ['evidence', 'handle', 'ticket'],
    batch: identity ? undefined : ['handle', 'ticket'],
  }
}

function summaryChart(labelKey: (r: Row) => string, valueKey: string, label: string, unit?: string) {
  return (rows: Row[]) => (
    <div className="rounded-lg border border-line bg-surface p-3">
      <BarBlock data={rows.map((r) => ({ name: labelKey(r), value: Number(r[valueKey]) || 0 }))} label={label} unit={unit} />
    </div>
  )
}

const per100 = (r: Row) => {
  const n = num(r, 'armKilometers')
  if (n !== undefined) return n.toFixed(2)
  const km = num(r, 'liCheng')
  const c = num(r, 'armCount')
  return km && c !== undefined ? ((100 * c) / km).toFixed(2) : '0.00'
}

const summaryFilters: FilterDef[] = [{ kind: 'dates', preset: 'week' }, { kind: 'alarmGroup', param: 'armType' }]

const armSummary = (id: string, title: string, action: string, nameKey: string, nameHeader: string, extra: ColumnDef[] = [], filters: FilterDef[] = summaryFilters): ListConfig => ({
  id,
  title,
  description: 'Alarmas por cada 100 km en el periodo elegido.',
  action,
  filters,
  columns: [
    col('name', nameHeader, (r) => dash(r[nameKey]), { primary: true, priority: true }),
    col('count', 'Alarmas', (r) => dash(r.armCount), { priority: true }),
    col('km', 'Distancia (km)', (r) => dash(r.liCheng)),
    col('per100', 'Alarmas por 100 km', per100, { priority: true }),
    ...extra,
  ],
  rowKey: (r) => str(r, nameKey) || str(r, 'id'),
  summary: summaryChart((r) => str(r, nameKey), 'armCount', 'Alarmas'),
})

const gradeConfig = (id: string, title: string, objectType: number | undefined, nameKey: string, nameHeader: string): ListConfig => ({
  id,
  title,
  description: 'Puntaje de seguridad: más alto es mejor.',
  action: ACTIONS.driverGrade,
  fixedParams: objectType === undefined ? {} : { objectType },
  filters: [{ kind: 'dates', preset: 'week' }],
  columns: [
    col('rank', 'Posición', (r) => dash(r.index), { priority: true }),
    col('name', nameHeader, (r) => dash(r[nameKey]), { primary: true, priority: true }),
    company,
    col('score', 'Puntaje', (r) => dash(r.totalScore), { priority: true }),
  ],
  rowKey: (r) => str(r, nameKey) + str(r, 'index'),
})

const driverFilters: FilterDef[] = [
  { kind: 'dates' },
  plateFilter,
  handleFilter,
  {
    kind: 'select',
    key: 'typeStatus',
    label: 'Resultado',
    options: [
      { value: '-1', label: 'Todos' },
      { value: '1', label: 'Identificación correcta' },
      { value: '0', label: 'Fallo de identificación' },
    ],
  },
]

const ticketFilters: FilterDef[] = [
  { kind: 'dates', preset: 'month' },
  { kind: 'text', key: 'ticketCode', label: 'Código del ticket' },
  { kind: 'text', key: 'vehino', label: 'Placa' },
]

/** `loadTickePage` filtra por fechas del ticket y por un JSON con código y placa. */
const ticketParams = (p: CmsParams): CmsParams => {
  const { begintime, endtime, ticketCode, vehino, ...rest } = p
  return { ...rest, ticketTimeStart: begintime, ticketTimeEnd: endtime, json: JSON.stringify({ id: ticketCode ?? '', vehiIdno: vehino ?? '' }) }
}

const ticketCols = [
  col('code', 'Código', (r) => dash(r.id), { primary: true, priority: true }),
  col('plate', 'Placa', (r) => dash(r.vehiIdno), { priority: true }),
  company,
  col('count', 'Alarmas', (r) => dash(r.alarmCount), { priority: true }),
  col('astart', 'Primera alarma', (r) => formatDateTime(r.armTimeStart)),
  col('aend', 'Última alarma', (r) => formatDateTime(r.armTimeEnd)),
  col('created', 'Creación', (r) => formatDateTime(r.createTime)),
]

export const CONFIGS: Record<string, ListConfig> = {
  safeAlarmHandle: {
    ...alarmBase,
    id: 'safeAlarmHandle',
    title: 'Atención de alarmas de seguridad activa',
    description: 'Revisa la evidencia, maneja la alarma, apela o genera un ticket. Marca varias para manejarlas juntas.',
    fixedParams: { objectType: 7, isTicket: 'Y' },
    rowActions: ['evidence', 'handle', 'requestAttachment', 'appeal', 'ticket'],
    batch: ['handle', 'ticket', 'report'],
  },
  safeAlarmAppeal: {
    id: 'safeAlarmAppeal',
    title: 'Apelación de alarmas',
    description: 'Tus apelaciones por alarmas que consideras errores. Las devueltas se pueden corregir.',
    action: ACTIONS.appealList,
    fixedParams: { pageType: 1, handleStatus: 2, reportStatus: 5, isTicket: 'Y' },
    filters: appealFilters,
    columns: appealColumns,
    rowKey: (r) => str(r, 'id') || guidKey(r),
    rowTitle: plateTitle,
    rowActions: ['evidence', 'editAppeal'],
    detail: (r) => <AppealInfo row={r} />,
  },
  safeAlarmAppealAudit: {
    id: 'safeAlarmAppealAudit',
    title: 'Revisión de apelaciones de alarmas',
    description: 'Aprueba, devuelve o rechaza las apelaciones pendientes o con revisión vencida.',
    action: ACTIONS.appealList,
    fixedParams: { pageType: 2, handleStatus: 2, reportStatus: 5, isTicket: 'Y' },
    filters: appealFilters,
    columns: appealColumns,
    rowKey: (r) => str(r, 'id') || guidKey(r),
    rowTitle: plateTitle,
    rowActions: ['audit', 'evidence'],
    detail: (r) => <AppealInfo row={r} />,
  },
  alarmFalsePositiveQuery: {
    ...alarmBase,
    id: 'alarmFalsePositiveQuery',
    title: 'Consulta de falsos positivos de alarmas',
    description: 'Alarmas marcadas como falso positivo, con el motivo indicado.',
    fixedParams: { handleStatus: 1, handleWay: 5, reportStatus: 5, isTicket: 'Y' },
    filters: [{ kind: 'dates' }, plateFilter, { kind: 'alarmGroup' }, levelFilter],
    columns: [plate, type, level, start, driver, company, col('reason', 'Motivo', (r) => dash(handleText(r)), { priority: true }), col('user', 'Marcada por', (r) => dash(r.handleuser)), col('htime', 'Fecha de manejo', (r) => formatDateTime(r.handleTime))],
    rowActions: ['evidence'],
  },
  ticketHandle: {
    id: 'ticketHandle',
    title: 'Atención de tickets',
    description: 'Un ticket agrupa las alarmas de una misma placa.',
    action: ACTIONS.ticketList,
    fixedParams: { type: 'handle' },
    filters: ticketFilters,
    mapParams: ticketParams,
    columns: [...ticketCols, col('state', 'Estado', (r) => (num(r, 'handle') === 1 ? 'Resuelto' : 'Sin resolver'), { priority: true })],
    rowKey: (r) => str(r, 'id'),
    rowTitle: (r) => `Ticket ${str(r, 'id')} · ${str(r, 'vehiIdno')}`,
    rowActions: ['ticketHandle', 'ticketEdit'],
    detail: (r) => <TicketAlarms row={r} />,
  },
  ticketFile: {
    id: 'ticketFile',
    title: 'Archivo de tickets',
    description: 'Consulta de tickets ya cerrados.',
    action: ACTIONS.ticketList,
    fixedParams: { type: 'file' },
    filters: ticketFilters,
    mapParams: ticketParams,
    columns: [...ticketCols, col('by', 'Resuelto por', (r) => dash(r.handleUserName)), col('hat', 'Fecha de resolución', (r) => formatDateTime(r.handleTime))],
    rowKey: (r) => str(r, 'id'),
    rowTitle: (r) => `Ticket ${str(r, 'id')} · ${str(r, 'vehiIdno')}`,
    detail: (r) => <TicketAlarms row={r} />,
  },
  safeAlarm_performance: {
    id: 'safeAlarm_performance',
    title: 'Consulta de evidencia de seguridad activa',
    description: 'Fotos y videos de alarmas por vehículo.',
    action: ACTIONS.mediaGallery,
    fixedParams: { byId: 1, status: 0, desc: 1 },
    filters: [
      { kind: 'dates' },
      plateFilter,
      { kind: 'alarmGroup' },
      {
        kind: 'select',
        key: 'mediaType',
        label: 'Tipo de archivo',
        options: [
          { value: '-1', label: 'Fotos y videos' },
          { value: '0', label: 'Solo fotos' },
          { value: '1', label: 'Solo videos' },
        ],
      },
    ],
    columns: [
      col('thumb', 'Vista previa', (r) => <Thumb row={r} />, { priority: true }),
      col('plate', 'Placa', (r) => dash(r.vehiIdno ?? r.vid), { primary: true, priority: true }),
      col('type', 'Tipo de alarma', (r) => (r.armType == null ? '—' : typeText(r)), { priority: true }),
      col('time', 'Fecha', (r) => formatDateTime(r.fb ?? r.st ?? r.bTimeStr)),
      col('chn', 'Canal', (r) => dash(r.chn)),
    ],
    rowKey: (r) => str(r, 'fl') + str(r, 'fo') + str(r, 'guid'),
    rowTitle: (r) => `Evidencia · ${str(r, 'vehiIdno')}`,
    detail: (r) => <MediaPreview row={r} />,
  },
  comprehensiveSafeKeyAlarmReport: {
    ...alarmBase,
    id: 'comprehensiveSafeKeyAlarmReport',
    title: 'Informe integral de alarmas clave',
    description: 'Alarmas de los tipos clave configurados en el servidor.',
    fixedParams: { isKeyAlarm: 1 },
    rowActions: ['evidence', 'handle'],
  },
  Unreported_attachment_alarm: {
    ...alarmBase,
    id: 'Unreported_attachment_alarm',
    title: 'Alarmas sin adjunto reportado',
    description: 'Alarmas cuyo equipo no subió fotos ni videos. Revisa si el equipo falla.',
    fixedParams: { status: 2, selectNoAttachmentAlarm: 'true', isTicket: 'Y' },
    filters: [{ kind: 'dates' }, plateFilter, { kind: 'alarmGroup' }],
    columns: [plate, type, level, start, driver, company, duration, speed, position, attachments],
    rowActions: ['evidence'],
  },
  Unalarmed_mileage_analysis: {
    id: 'Unalarmed_mileage_analysis',
    title: 'Análisis de kilometraje sin alarmas',
    description: 'Vehículos con muchos kilómetros sin una sola alarma: pueden tener el equipo de seguridad averiado.',
    action: ACTIONS.unalarmedMileage,
    fixedParams: { objectType: 1 },
    filters: [plateFilter, { kind: 'text', key: 'unalarmedMileage', label: 'Kilómetros sin alarma (mínimo)', placeholder: 'Ejemplo: 500' }],
    columns: [
      col('plate', 'Placa', (r) => dash(r.vehiIdno), { primary: true, priority: true }),
      company,
      col('online', 'En línea', (r) => (r.online === 1 || r.online === true || r.online === '1' ? 'Sí' : 'No')),
      col('gps', 'Última señal', (r) => formatDateTime(r.gpsTime)),
      col('last', 'Última alarma', (r) => formatDateTime(r.alarmTime)),
      col('lastType', 'Tipo de la última alarma', (r) => (r.armType == null ? dash(r.armTypeStr && '—') : alarmName(r.armType))),
      col('km', 'Kilómetros sin alarma', (r) => dash(r.noAlarmMileage ?? (num(r, 'liCheng') !== undefined && num(r, 'alarmMileage') !== undefined ? (num(r, 'liCheng') as number) - (num(r, 'alarmMileage') as number) : undefined)), { priority: true }),
    ],
    rowKey: (r) => str(r, 'vehiIdno'),
  },
  'subiao-companyArm-report': armSummary('subiao-companyArm-report', 'Análisis de alarmas por empresa', ACTIONS.companyArm, 'companyName', 'Empresa'),
  'subiao-vehicleArm-report': armSummary('subiao-vehicleArm-report', 'Análisis de alarmas por vehículo', ACTIONS.vehicleArm, 'vehiIdno', 'Placa', [company], [...summaryFilters, plateFilter]),
  'subiao-driverArm-report': armSummary('subiao-driverArm-report', 'Análisis de alarmas por conductor', ACTIONS.driverArm, 'driverName', 'Conductor', [company, col('score', 'Calificación', (r) => dash(r.totalScore))]),
  'subiao-vehicleType-report': {
    id: 'subiao-vehicleType-report',
    title: 'Análisis por tipo de vehículo',
    description: 'Alarmas y tasa de manejo por tipo de vehículo.',
    action: ACTIONS.vehicleTypeArm,
    filters: [{ kind: 'dates', preset: 'week' }],
    columns: [
      col('vt', 'Tipo de vehículo', (r) => dash(r.vt), { primary: true, priority: true }),
      col('total', 'Vehículos', (r) => dash(r.vehiTotal)),
      col('sum', 'Alarmas', (r) => dash(r.alarmSum), { priority: true }),
      col('hsum', 'Manejadas', (r) => dash(r.alarmHandleSum)),
      col('rate', 'Tasa de manejo', (r) => dash(r.handleRate), { priority: true }),
      col('resp', 'Tiempo medio de respuesta', (r) => dash(r.handleTimeRate)),
    ],
    rowKey: (r) => str(r, 'vt'),
    summary: summaryChart((r) => str(r, 'vt'), 'alarmSum', 'Alarmas'),
  },
  'subiao-driverGrade-report': gradeConfig('subiao-driverGrade-report', 'Calificación del conductor', undefined, 'driverName', 'Conductor'),
  'subiao-vehicleGrade-report': gradeConfig('subiao-vehicleGrade-report', 'Calificación del vehículo', 1, 'vehiIdno', 'Placa'),
  'subiao-companyGrade-report': gradeConfig('subiao-companyGrade-report', 'Calificación de la empresa', 2, 'companyName', 'Empresa'),
  'drivingBehavior-unknow': {
    ...alarmBase,
    id: 'drivingBehavior-unknow',
    title: 'Informe de identificación del conductor',
    description: 'Eventos de reconocimiento del conductor y su resultado.',
    action: ACTIONS.driverDetail,
    fixedParams: { pageType: 0, isInt: 1 },
    filters: driverFilters,
    rowActions: ['evidence', 'identResult'],
  },
  'safeAlarm-performance-driver': {
    ...alarmBase,
    id: 'safeAlarm-performance-driver',
    title: 'Evidencia de identificación del conductor',
    description: 'Foto registrada frente a la foto capturada por el equipo.',
    action: ACTIONS.driverDetail,
    fixedParams: { pageType: 3, isInt: 1 },
    filters: driverFilters,
    rowActions: ['evidence', 'identResult'],
  },
}

for (const name of Object.keys(EVIDENCE_CATEGORY)) CONFIGS[name] = evidenceConfig(name)
