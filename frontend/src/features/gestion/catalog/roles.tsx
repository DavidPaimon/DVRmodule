import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Row } from '../engine/types'
import { PrivilegeTree } from '../pages/PrivilegeTree'
import { col, str } from './common'

/** 662 y 680 funcionan al revés en el CMS: marcadas = restringidas. En pantalla se muestran como «concedido». */
const INVERTED = ['662', '680']

const csv = (s: unknown) => new Set(String(s ?? '').split(',').filter(Boolean))

/** Permisos concedidos (semántica de pantalla) a partir de la cadena del CMS. */
export function grantedFromCms(privilege: unknown): string {
  const ids = csv(privilege)
  for (const i of INVERTED) if (ids.has(i)) ids.delete(i)
  else ids.add(i)
  return [...ids].join(',')
}

/**
 * Cadena de permisos del CMS a partir de lo elegido. Se parte de los permisos originales para no perder los que el
 * árbol no muestra (reportes personalizados) y se aplican las reglas del CMS.
 */
export function cmsFromGranted(granted: unknown, originalPrivilege: unknown, initialGranted: unknown): string {
  const now = csv(granted)
  const before = csv(initialGranted)
  const out = csv(originalPrivilege)
  for (const i of now) if (!before.has(i)) out.add(i)
  for (const i of before) if (!now.has(i)) out.delete(i)
  for (const i of INVERTED) {
    if (now.has(i)) out.delete(i)
    else out.add(i)
  }
  const custom = [...out].some((i) => /^\d+$/.test(i) && Number(i) > 20000 && Number(i) < 200000)
  if (custom) out.add('2')
  if (out.has('673')) out.add('668')
  if (out.has('674')) out.add('666')
  if ([...out].some((i) => /^50[1-7]$/.test(i))) out.add('50')
  return `,${[...out].join(',')},`
}

export const roles: EntityConfig = {
  id: 'roles',
  menuName: 'AllRoleInfo',
  title: 'Roles',
  description: 'Conjuntos de permisos que se asignan a los usuarios.',
  singular: 'rol',
  gender: 'm',
  privileges: { create: [32, 133], edit: [32, 133], remove: [32, 133] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'name'),
  list: { action: 'StandardRoleAction_loadRoles', query: { type: '1' }, searchParam: 'name', searchPlaceholder: 'Nombre del rol o empresa' },
  columns: [
    col('name', 'Rol', 'name', { primary: true }),
    col('company', 'Empresa', 'company.name'),
    { key: 'share', header: 'Compartido con todas las empresas', render: (r) => (r.share === 1 ? 'Sí' : 'No') },
  ],
  fields: [
    { name: 'name', label: 'Nombre del rol', type: 'text', maxLength: 32, required: true, createOnly: true },
    { name: 'company.id', label: 'Empresa', type: 'company', required: true, createOnly: true },
    { name: 'share', label: 'Compartir con todas las empresas', type: 'checkbox', asNumber: true },
    {
      name: 'privilege',
      label: 'Permisos',
      type: 'custom',
      wide: true,
      render: (p) => <PrivilegeTree {...p} />,
      validate: (v) => {
        const g = csv(v)
        if (g.size === 0) return 'Elige al menos un permiso.'
        if (g.has('158') && g.has('159')) return 'No se pueden conceder a la vez «Apelación de alarmas» y «Auditoría de alarmas».'
        if (g.has('5') && ![...g].some((i) => i.startsWith('5-'))) return 'Si concedes «Configurar reglas», elige al menos un tipo de regla.'
        return undefined
      },
    },
  ],
  find: { action: 'StandardRoleAction_findUserRole', idParam: 'id', pick: (resp) => (resp.role ?? {}) as Row },
  toValues: (rec) => ({
    name: str(rec, 'name'),
    'company.id': str(rec, 'company.id') || String((rec.company as Row | undefined)?.id ?? ''),
    share: rec.share === 1,
    privilege: grantedFromCms(rec.privilege),
  }),
  save: {
    action: 'StandardRoleAction_mergeUserRole',
    encoding: 'json-field',
    build: (values, original, mode, initial) => {
      const base = defaultBuild({ ...roles, fields: roles.fields.filter((f) => f.name !== 'privilege') }, values, original, mode, initial)
      base.privilege = cmsFromGranted(values.privilege, original?.privilege, initial?.privilege)
      if (mode === 'create') base.chn = 0
      if (original) base.id = original.id
      return base
    },
  },
  remove: {
    action: 'StandardRoleAction_deleteUserRole',
    idParam: 'id',
    blockedReason: (r) => (r.view === false ? 'Este rol no se puede borrar con tu cuenta.' : undefined),
  },
  removeNote: 'Los vehículos que lo tengan asignado perderán sus permisos.',
  formSize: 'xl',
}
