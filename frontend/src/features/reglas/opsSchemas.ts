import { localInputToStamp, nowLocalInput, toLocalInput } from '../../shared/lib/datetime'
import { choice, num, opts, txt } from './form/builders'
import type { Check, Field, Values } from './form/schema'
import { str, type OmInput, type ParamTaskInput, type RemoteTaskInput, type Row } from './ops'
import { UPGRADE_TYPES } from './upgradeSchema'

const TASK_TYPE = opts(['0', 'Inmediata'], ['1', 'Programada'])
const timed = (v: Values) => v.taskType === '1'
const dt = (id: string, label: string): Field => ({ kind: 'datetime', id, label, required: true, showIf: timed })
const endAfterStart: Check = (v) => (timed(v) && String(v.beginTime) !== '' && String(v.endTime) !== '' && String(v.beginTime) >= String(v.endTime) ? ['endTime', 'El fin debe ser posterior al inicio.'] : undefined)

// ---- Tareas de parámetros ----
export const PARAM_TASK_FIELDS: Field[] = [
  txt('taskName', 'Nombre de la tarea', 64, { req: true, format: 'alnum', hint: 'Solo letras, números, espacios, guion y guion bajo.' }),
  choice('taskType', 'Tipo de tarea', TASK_TYPE, '0'),
  dt('beginTime', 'Inicio'),
  dt('endTime', 'Fin'),
  txt('taskRemark', 'Nota', 256, { multiline: true }),
]
export const PARAM_TASK_CHECKS = [endAfterStart]

export const paramTaskDefaults = (): Values => ({ taskName: '', taskType: '0', beginTime: nowLocalInput(), endTime: nowLocalInput(30), taskRemark: '' })
export const paramTaskFromRow = (r: Row): Values => ({
  taskName: str(r.taskName),
  taskType: str(r.taskType || '0'),
  beginTime: toLocalInput(r.beginTime),
  endTime: toLocalInput(r.endTime),
  taskRemark: str(r.taskRemark),
})
/** En tareas inmediatas el cliente web manda la hora actual como inicio y fin. */
export function paramTaskToInput(v: Values, id?: string): ParamTaskInput {
  const now = localInputToStamp(nowLocalInput())
  const timedTask = v.taskType === '1'
  return {
    ...(id ? { id } : {}),
    taskName: String(v.taskName).trim(),
    taskType: String(v.taskType),
    beginTime: timedTask ? localInputToStamp(String(v.beginTime)) : now,
    endTime: timedTask ? localInputToStamp(String(v.endTime)) : now,
    taskRemark: String(v.taskRemark).trim(),
  }
}

// ---- Actualización remota ----
const port = (id: string, label: string): Field => num(id, label, { min: 0, max: 65535 })
export const REMOTE_MAIN: Field[] = [
  txt('updateName', 'Nombre de la tarea', 32, { req: true }),
  txt('updateTargetSoftVersion', 'Versión de destino', 64, { req: true }),
  choice('updateType', 'Tipo de actualización', UPGRADE_TYPES, '0'),
  choice('taskType', 'Tipo de tarea', TASK_TYPE, '0'),
  dt('beginTime', 'Inicio'),
  dt('endTime', 'Fin'),
]
export const REMOTE_MORE: Field[] = [
  txt('updateUrl', 'Dirección del archivo (URL)', 256),
  txt('updateDname', 'Punto de marcación', 32),
  txt('updateDuser', 'Usuario de descarga', 32),
  { kind: 'secret', id: 'updateDpwd', label: 'Contraseña de descarga', max: 32 },
  txt('updateAddress', 'Dirección del servidor', 256),
  port('updateTcpPort', 'Puerto TCP'),
  port('updateUdpPort', 'Puerto UDP'),
  txt('updateProId', 'Fabricante', 32),
  txt('updateHardVer', 'Versión de hardware', 32),
  txt('updateSoftVer', 'Versión de firmware', 32),
  num('updateLimitTime', 'Límite de conexión al servidor', { min: 0, max: 999999999, unit: 's' }),
]
export const REMOTE_CHECKS = [endAfterStart]
const REMOTE_KEYS = [...REMOTE_MAIN, ...REMOTE_MORE].map((f) => f.id)

export const remoteDefaults = (): Values => {
  const out: Values = {}
  for (const k of REMOTE_KEYS) out[k] = ''
  return { ...out, updateType: '0', taskType: '0', beginTime: nowLocalInput(), endTime: nowLocalInput(30) }
}
export function remoteFromRow(r: Row): Values {
  const out = remoteDefaults()
  for (const k of REMOTE_KEYS) if (r[k] !== undefined && r[k] !== null) out[k] = String(r[k])
  out.beginTime = toLocalInput(r.beginTime ?? r.taskBeginTimeStr)
  out.endTime = toLocalInput(r.endTime ?? r.taskEndTimeStr)
  return out
}
export function remoteToInput(v: Values, id?: string): RemoteTaskInput {
  const out: RemoteTaskInput = {}
  for (const k of REMOTE_KEYS) out[k] = String(v[k] ?? '').trim()
  const now = localInputToStamp(nowLocalInput())
  const timedTask = v.taskType === '1'
  out.beginTime = timedTask ? localInputToStamp(String(v.beginTime)) : now
  out.endTime = timedTask ? localInputToStamp(String(v.endTime)) : now
  if (id) out.id = id
  return out
}

// ---- Tareas OM ----
export const OM_TYPES = opts(['1', 'Configuración de parámetros'], ['2', 'Actualización'], ['3', 'Otra'])
export const OM_FIELDS: Field[] = [
  txt('maintenanceName', 'Nombre de la tarea', 50, { req: true, format: 'alnum' }),
  choice('type', 'Tipo de tarea', OM_TYPES, '1'),
  txt('taskFileUrl', 'Archivo de la tarea (URL)', 123),
  txt('taskContent', 'Definición de la tarea', 2000, { multiline: true }),
  txt('taskDescribe', 'Descripción', 2000, { multiline: true }),
]
export const omDefaults = (): Values => ({ maintenanceName: '', type: '1', taskFileUrl: '', taskContent: '', taskDescribe: '' })
export const omFromRow = (r: Row): Values => ({
  maintenanceName: str(r.maintenanceName),
  type: str(r.type || '1'),
  taskFileUrl: str(r.taskFileUrl),
  taskContent: str(r.taskContent),
  taskDescribe: str(r.taskDescribe),
})
export const omToInput = (v: Values, id?: string): OmInput => ({
  ...(id ? { id } : {}),
  maintenanceName: String(v.maintenanceName).trim(),
  type: String(v.type),
  taskContent: String(v.taskContent).trim(),
  taskDescribe: String(v.taskDescribe).trim(),
  taskFileUrl: String(v.taskFileUrl).trim(),
})
