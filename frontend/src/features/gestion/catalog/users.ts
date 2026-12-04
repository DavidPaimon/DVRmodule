import { md5 } from '../../../shared/lib/md5'
import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row, Values } from '../engine/types'
import { getPath, toDateTimeInput } from '../engine/values'
import { colDateTime, col, colMap, opt, passwordAction, str } from './common'

const ESTADO_USUARIO = [opt(1, 'Activo'), opt(0, 'Inhabilitado'), opt(2, 'Borrado')]
const t = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })

const fields: Field[] = [
  t('account', 'Cuenta', 20, { required: true, noSpaces: true, createOnly: true, section: 'Acceso' }),
  t('name', 'Nombre', 20, { section: 'Acceso' }),
  { name: 'password', label: 'Contraseña', type: 'password', required: 'create', only: 'create', maxLength: 16, pattern: /^.{4,16}$/, patternMessage: 'La contraseña debe tener entre 4 y 16 caracteres.', section: 'Acceso' },
  {
    name: 'confirmPwd',
    label: 'Repite la contraseña',
    type: 'password',
    required: 'create',
    only: 'create',
    maxLength: 16,
    section: 'Acceso',
    validate: (v, values) => (v !== values.password ? 'Las contraseñas no coinciden.' : undefined),
  },
  { name: 'company.id', label: 'Empresa', type: 'company', required: true, section: 'Acceso' },
  { name: 'roleId', label: 'Rol', type: 'select', source: 'roles', required: true, asNumber: true, section: 'Acceso', hint: 'Define qué puede ver y hacer la cuenta.' },
  { name: 'status', label: 'Estado', type: 'select', options: [opt(1, 'Activo'), opt(0, 'Inhabilitado')], asNumber: true, default: '1', section: 'Acceso' },
  { name: 'validity', label: 'Vigente hasta', type: 'datetime', section: 'Acceso', hint: 'Vacío = sin vencimiento. No puede ser anterior a ahora.' },
  { name: 'singleLogin', label: 'Una sola sesión a la vez', type: 'checkbox', asNumber: true, section: 'Acceso' },
  { name: 'modifyPassword', label: 'No permitir que cambie su contraseña', type: 'checkbox', asNumber: true, section: 'Acceso' },
  { name: 'maxLoginNumber', label: 'Sesiones simultáneas permitidas', type: 'number', integer: true, min: 0, max: 999999999, advanced: true },
  { name: 'phone', label: 'Teléfono', type: 'phone', maxLength: 20, section: 'Contacto' },
  { name: 'email', label: 'Correo', type: 'email', maxLength: 50, section: 'Contacto' },
  t('identity', 'Identidad', 20, { advanced: true }),
  t('industry', 'Industria', 20, { advanced: true }),
  t('post', 'Cargo', 20, { advanced: true }),
  t('departmentEx', 'Departamento', 20, { advanced: true }),
  t('phoneEx', 'Teléfono adicional', 20, { advanced: true }),
  t('idNumber', 'Número de documento', 20, { advanced: true }),
  { name: 'accountCategory', label: 'Categoría de la cuenta', type: 'select', options: [opt(0, 'Sin definir'), opt(1, 'Puesto de llamadas')], asNumber: true, default: '0', advanced: true },
  { name: 'userPosts', label: 'Nivel de puesto', type: 'select', options: [opt(0, 'Promedio'), opt(1, 'Líder')], asNumber: true, default: '0', advanced: true },
  { name: 'openAutoAuthorize', label: 'Autorizar vehículos nuevos automáticamente', type: 'checkbox', asNumber: true, advanced: true },
]

// El registro de usuario del CMS usa abreviaturas (act, nm, pid, stu…): se traducen en ambos sentidos.
const FROM: Record<string, string> = {
  account: 'act', name: 'nm', 'company.id': 'pid', roleId: 'rid', status: 'stu', validity: 'vld', singleLogin: 'isSingleLogin', modifyPassword: 'cps',
}

function userValues(rec: Row): Values {
  const out: Values = {}
  for (const f of fields) {
    const raw = getPath(rec, FROM[f.name] ?? f.name)
    if (f.type === 'password') out[f.name] = ''
    else if (f.type === 'checkbox') out[f.name] = raw === 1 || raw === true
    else if (f.type === 'datetime') out[f.name] = toDateTimeInput(raw)
    else out[f.name] = raw === null || raw === undefined ? '' : String(raw)
  }
  return out
}

export const users: EntityConfig = {
  id: 'usuarios',
  menuName: 'AllUserInfo',
  title: 'Usuarios',
  description: 'Cuentas de acceso, su rol y su estado.',
  singular: 'usuario',
  gender: 'm',
  privileges: { create: [33], edit: [33], remove: [33] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'act'),
  list: {
    action: 'StandardUserAction_loadUsers',
    query: { type: '1', nomalCancelQueryAuthorize: 'true' },
    searchParam: 'name',
    searchPlaceholder: 'Cuenta, nombre o empresa',
  },
  columns: [
    col('act', 'Cuenta', 'act', { primary: true }),
    col('nm', 'Nombre'),
    col('pnm', 'Empresa'),
    colMap('stu', 'Estado', ESTADO_USUARIO),
    colDateTime('utm', 'Actualizado'),
    col('phone', 'Teléfono'),
    col('email', 'Correo'),
    col('roleStr', 'Rol'),
  ],
  fields,
  find: { action: 'StandardUserAction_findUserAccount', idParam: 'id', query: { type: 'edit', showCompanyType: '1' }, pick: (resp) => (resp.user ?? {}) as Row },
  toValues: userValues,
  save: {
    action: 'StandardUserAction_mergeUserAccount',
    encoding: 'json-field',
    // TODO-verificar: claves de mergeUserAccount según el análisis (account, name, encryptPwd, company{id}, roleId…).
    build: (values, original, mode, initial) => {
      const diff = defaultBuild({ ...users, fields: fields.filter((f) => f.type !== 'password') }, values, null, mode, initial)
      const out: Row = { ...(mode === 'edit' && original ? { id: original.id } : {}), ...diff }
      if (mode === 'create') out.encryptPwd = md5(String(values.password))
      if (mode === 'edit' && original) {
        // En edición se reenvían los valores vigentes: el CMS sustituye el registro completo.
        for (const f of fields) {
          if (f.type === 'password' || f.name in out) continue
          if (f.name === 'company.id') out.company = { id: Number(values['company.id']) }
          else if (f.type === 'checkbox') out[f.name] = values[f.name] ? 1 : 0
          else out[f.name] = f.asNumber && values[f.name] !== '' ? Number(values[f.name]) : (values[f.name] ?? '')
        }
      }
      if (typeof out.validity === 'string') out.validity = out.validity.replace('T', ' ') + (out.validity.length === 16 ? ':00' : '')
      return out
    },
  },
  check: (v) => {
    const out: Record<string, string> = {}
    if (v.validity && String(v.validity) < new Date().toISOString().slice(0, 16)) out.validity = 'La fecha de vencimiento no puede ser anterior a ahora.'
    return out
  },
  remove: {
    action: 'StandardUserAction_deleteUserAccount',
    idParam: 'id',
    blockedReason: (r) => (r.at === 1 ? 'Es la cuenta maestra de una empresa y no se puede borrar.' : undefined),
  },
  rowActions: [passwordAction({ idOf: (r) => str(r, 'id'), subject: 'el usuario' })],
}
