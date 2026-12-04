import type { EntityConfig, Row } from '../engine/types'
import { col, str } from './common'

/** Regiones administrativas (división de China). Prioridad baja; se muestra solo con el privilegio de región. */
export const regions: EntityConfig = {
  id: 'regiones',
  menuName: 'AllRegionInfoV9',
  title: 'Regiones',
  description: 'División administrativa con código oficial de 6 dígitos.',
  singular: 'región',
  gender: 'f',
  privileges: { create: [42], edit: [42], remove: [42] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'name'),
  list: { action: 'StandardRegionAction_loadRegions', query: { type: '1' }, searchParam: 'name', searchPlaceholder: 'Nombre de la región' },
  columns: [col('name', 'Nombre', 'name', { primary: true }), col('regionCode', 'Código'), col('parentName', 'Región superior')],
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', maxLength: 32, required: true },
    { name: 'regionCode', label: 'Código', type: 'text', maxLength: 6, required: true, pattern: /^\d{6}$/, patternMessage: 'El código tiene 6 dígitos.' },
    { name: 'parentId', label: 'Región superior', type: 'select', source: 'regions', asNumber: true, hint: 'Vacío = región raíz.' },
  ],
  find: { action: 'StandardRegionAction_getRegion', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.region ?? resp.info ?? {}) as Row },
  save: { action: 'StandardRegionAction_mergeRegion', encoding: 'json-field' },
  remove: { action: 'StandardRegionAction_deleteRegion', idParam: 'id' },
  notes: 'TODO-verificar: formulario inferido del código del CMS (el listado de prueba estaba vacío).',
}
