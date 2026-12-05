import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row } from '../engine/types'
import { col, colClean, resolveVehicleId, str } from './common'

const n = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'number', integer: true, min: 0, maxLength, required: true, ...extra })

/** Mantenimiento programado. Usa los endpoints REST nuevos del CMS (`/upkeep_manage/*`), no las acciones `.action`. */
export const upkeep: EntityConfig = {
  id: 'mantenimiento-programado',
  menuName: 'AllUpkeepInfo',
  title: 'Mantenimiento programado',
  description: 'Servicios periódicos por kilometraje y por días, con aviso previo.',
  singular: 'plan de mantenimiento',
  gender: 'm',
  privileges: { create: [888], edit: [888], remove: [888] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'vehiIdNo') || str(r, 'vehiIDNO'),
  list: { action: 'upkeep_manage/list', rest: true, searchParam: 'name', searchPlaceholder: 'Placa' },
  columns: [
    col('vehiIdNo', 'Placa', 'vehiIdNo', { primary: true }),
    col('upkeepMileage', 'Cada (km)'),
    col('upkeepDay', 'Cada (días)'),
    colClean('upkeepStatuStr', 'Estado'),
    col('remindDay', 'Aviso (días)'),
    colClean('nextUpkeepDayStr', 'Próxima fecha'),
  ],
  fields: [
    { name: 'vehiIdNo', label: 'Placa', type: 'text', maxLength: 20, required: true, noSpaces: true, createOnly: true, hint: 'Debe existir en Vehículos.' },
    n('upkeepMileage', 'Cada cuántos kilómetros', 8),
    n('upkeepDay', 'Cada cuántos días', 3, { max: 999 }),
    n('recentUpkeepMileage', 'Kilometraje del último servicio', 8),
    { name: 'recentUpkeepDay', label: 'Fecha del último servicio', type: 'date', dateRaw: true, required: true, default: new Date().toISOString().slice(0, 10) },
    n('remindDay', 'Días de aviso', 3, { max: 999 }),
    { name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 512, wide: true },
  ],
  find: { action: 'upkeep_manage/getUpkeepById', rest: true, idParam: 'id', query: { toMap: '0' }, pick: (resp) => ((resp.data ?? resp) as Row) },
  save: {
    action: 'upkeep_manage/merge',
    rest: true,
    encoding: 'form',
    // El formulario original (UpkeepInfo.js:170-180) envía campos planos con `vehicleId` = id numérico del vehículo elegido y la placa en `vehiIdNo`.
    build: async (v, o, m, i) => {
      const base = defaultBuild(upkeep, v, o, m, i)
      const out: Row = { ...base, vehiIdNo: String(v.vehiIdNo).trim(), vehicleId: o ? o.vehicleId : await resolveVehicleId(v.vehiIdNo) }
      if (o) out.id = o.id
      return out
    },
  },
  remove: { action: 'upkeep_manage/delete', rest: true, idParam: 'id', method: 'POST' },
  unavailable: 'Esta pantalla usa un servicio del CMS que la pasarela todavía no expone. Se habilitará cuando se agregue esa ruta; no se perdió ningún dato.',
  notes: 'Campos y guardado verificados contra UpkeepManage/UpkeepInfo.js. Falta el router /api/gestionrest (docs/PENDIENTES.md).',
}
