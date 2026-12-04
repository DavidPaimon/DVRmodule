import type { ReactNode } from 'react'
import { useSections } from '../../navigation/useSections'
import { ChecklistField, type GroupedOption } from '../engine/ChecklistField'
import type { CustomFieldProps, EntityConfig, Row } from '../engine/types'
import { col, colDateTime, str } from './common'

/** Todas las funciones del menú del usuario, con su sección como grupo. */
export function useMenuOptions(): GroupedOption[] {
  const sections = useSections()
  return sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((l) => ({ value: l.name, label: l.label, group: s.label }))))
}

export function MenuChecklist(props: CustomFieldProps & { max?: number }): ReactNode {
  const options = useMenuOptions()
  return <ChecklistField {...props} options={options} />
}

export const menuGroups: EntityConfig = {
  id: 'grupos-de-menu',
  menuName: 'customMenuGroup',
  title: 'Grupos de menú',
  description: 'Subconjuntos del menú que se pueden mostrar a ciertas cuentas.',
  singular: 'grupo de menú',
  gender: 'm',
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'groupName'),
  list: { action: 'custom/menu/selectList', rest: true, searchParam: 'searchText', searchPlaceholder: 'Nombre del grupo' },
  columns: [col('groupName', 'Nombre', 'groupName', { primary: true }), col('groupKey', 'Clave'), colDateTime('createTime', 'Creado')],
  fields: [
    { name: 'groupName', label: 'Nombre del grupo', type: 'text', maxLength: 20, required: true, wide: true },
    {
      name: 'groupValue',
      label: 'Funciones incluidas',
      type: 'custom',
      wide: true,
      render: (p) => <MenuChecklist {...p} />,
      validate: (v) => (String(v ?? '').trim() ? undefined : 'Elige al menos una función.'),
    },
  ],
  find: { action: 'custom/menu/selectList', rest: true, idParam: 'id', pick: (resp) => (((resp.infos as Row[] | undefined)?.[0] ?? resp.data ?? {}) as Row) },
  save: {
    action: 'custom/menu/insert',
    rest: true,
    encoding: 'body',
    // TODO-verificar: el alta usa /custom/menu/insert y la edición /custom/menu/update (cuerpo {groupName, groupValue, id?}).
    build: (v, o) => ({ groupName: String(v.groupName).trim(), groupValue: String(v.groupValue), ...(o ? { id: o.id } : {}) }),
  },
  remove: { action: 'custom/menu/deleteById', rest: true, method: 'GET', idParam: 'id' },
  unavailable: 'Esta pantalla usa un servicio del CMS que la pasarela todavía no expone. Se habilitará cuando se agregue esa ruta; no se perdió ningún dato.',
  notes: 'TODO-verificar: el grupo se asigna a cuentas desde otra pantalla del CMS que aún no está clonada.',
}
