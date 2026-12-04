import type { EntityConfig, Field, Row } from '../engine/types'
import { INSTALL_OPTIONS, col, colDate, colMap, opt, str } from './common'

const ESTADO_SIM = [opt(1, 'Habilitada'), opt(0, 'No habilitada')]

const fields: Field[] = [
  { name: 'cardNum', label: 'Número de SIM', type: 'text', maxLength: 20, required: true, noSpaces: true, createOnly: true },
  { name: 'company.id', label: 'Empresa', type: 'company', required: true },
  { name: 'status', label: 'Estado', type: 'select', options: ESTADO_SIM, asNumber: true, default: '1' },
  { name: 'registrationTime', label: 'Fecha de registro', type: 'date' },
  { name: 'endTime', label: 'Vencimiento', type: 'date' },
  { name: 'city', label: 'Ciudad de emisión', type: 'text', maxLength: 15 },
  { name: 'operator', label: 'Operadora', type: 'text', maxLength: 15 },
  { name: 'msisdn', label: 'Línea (MSISDN)', type: 'text', maxLength: 20, pattern: /^[0-9a-zA-Z]*$/, patternMessage: 'La línea solo admite letras y números.' },
  { name: 'cardMerchant', label: 'Comerciante', type: 'text', maxLength: 50 },
  { name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 128 },
]

export const sims: EntityConfig = {
  id: 'sim',
  menuName: 'AllSIMInfo',
  title: 'Tarjetas SIM',
  description: 'Inventario de SIM y su vencimiento.',
  singular: 'tarjeta SIM',
  gender: 'f',
  privileges: { create: [34], edit: [34], remove: [34] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'cardNum'),
  list: {
    action: 'StandardSIMCardInfoAction_loadSIMInfos',
    query: { type: '1' },
    searchParam: 'num',
    searchPlaceholder: 'Número de SIM',
    filters: [
      { param: 'status', label: 'Estado', type: 'select', default: '2', options: [{ value: '2', label: 'Todos' }, ...ESTADO_SIM] },
      { param: 'install', label: 'Instalación', type: 'select', default: '2', options: [{ value: '2', label: 'Todas' }, ...INSTALL_OPTIONS] },
    ],
  },
  columns: [
    col('cardNum', 'Número de SIM', 'cardNum', { primary: true }),
    col('vehiIDNO', 'Placa'),
    col('devIDNO', 'Dispositivo'),
    colMap('status', 'Estado', ESTADO_SIM),
    colMap('install', 'Instalación', INSTALL_OPTIONS),
    col('companyName', 'Empresa', 'companyName'),
    col('operator', 'Operadora'),
    colDate('registrationTime', 'Registro'),
    colDate('endTime', 'Vencimiento'),
  ],
  fields,
  find: { action: 'StandardSIMCardInfoAction_findSIMInfo', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.sim ?? {}) as Row },
  save: { action: 'StandardSIMCardInfoAction_mergeSIMInfo', encoding: 'json-field' },
  check: (v) => (v.registrationTime && v.endTime && String(v.endTime) < String(v.registrationTime) ? { endTime: 'El vencimiento no puede ser anterior al registro.' } : {}),
  remove: {
    action: 'StandardSIMCardInfoAction_deleteSIMInfo',
    idParam: 'id',
    batch: { action: 'StandardSIMCardInfoAction_deleteSIMInfo', idsParam: 'id', extra: { batch: '1' } },
    blockedReason: (r) => (r.install === 1 ? 'Está instalada en un dispositivo. Desinstálala antes de borrarla.' : undefined),
  },
}
