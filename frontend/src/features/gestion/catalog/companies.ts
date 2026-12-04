import { md5 } from '../../../shared/lib/md5'
import { defaultBuild } from '../engine/crud'
import type { EntityConfig, Field, Row } from '../engine/types'
import { col, colDateTime, colMap, opt, passwordAction, str } from './common'

const INDUSTRIA = [
  opt(1, 'Logística'), opt(2, 'Alquiler'), opt(10, 'Mercancías peligrosas'), opt(11, 'Pasajeros'), opt(12, 'Bus'), opt(13, 'Transporte por aplicación'), opt(3, 'Pasajeros (otro)'),
  opt(4, 'Taxi'), opt(5, 'Concreto'), opt(6, 'Especial'), opt(9, 'Carbón'), opt(8, 'Taller'), opt(7, 'Maquinaria'), opt(0, 'Otras'),
]
const t = (name: string, label: string, maxLength: number, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', maxLength, ...extra })

/** TODO-verificar: las claves de mergeCompany se infieren de los nombres del registro que devuelve findCompany. */
const fields: Field[] = [
  t('name', 'Nombre de la empresa', 32, { required: true, section: 'Empresa' }),
  t('abbreviation', 'Cuenta principal', 20, { required: 'create', createOnly: true, noSpaces: true, section: 'Empresa', hint: 'Cuenta con la que ingresa la empresa. No se puede cambiar después.' }),
  { name: 'password', label: 'Contraseña de la cuenta principal', type: 'password', required: 'create', only: 'create', maxLength: 16, pattern: /^.{4,16}$/, patternMessage: 'La contraseña debe tener entre 4 y 16 caracteres.', section: 'Empresa' },
  { name: 'parentId', label: 'Departamento superior', type: 'company', section: 'Empresa' },
  { name: 'industryType', label: 'Industria', type: 'select', options: INDUSTRIA, asNumber: true, default: '1', section: 'Empresa' },
  t('code', 'Licencia de negocio', 32, { section: 'Empresa' }),
  { name: 'validity', label: 'Vigente hasta', type: 'datetime', section: 'Empresa' },
  t('legal', 'Representante legal', 20, { section: 'Contacto' }),
  { name: 'legalPhone', label: 'Teléfono del representante', type: 'phone', maxLength: 20, section: 'Contacto' },
  t('legalAddress', 'Dirección del representante', 20, { section: 'Contacto' }),
  t('linkMan', 'Contacto', 20, { section: 'Contacto' }),
  { name: 'linkPhone', label: 'Teléfono de contacto', type: 'phone', maxLength: 20, section: 'Contacto' },
  { name: 'linkEmail', label: 'Correo de contacto', type: 'email', maxLength: 30, section: 'Contacto' },
  { name: 'vehiAddDel', label: 'Puede agregar y quitar vehículos', type: 'checkbox', asNumber: true, advanced: true },
  { name: 'maxVehicleNum', label: 'Máximo de vehículos', type: 'number', integer: true, min: 0, max: 99999, advanced: true },
  t('area', 'Zona', 64, { advanced: true }),
  t('businessLicenseNum', 'Número de registro mercantil', 32, { advanced: true }),
  t('registeredCapital', 'Capital registrado', 20, { advanced: true }),
  t('address', 'Dirección', 60, { advanced: true }),
  { name: 'website', label: 'Sitio web', type: 'url', maxLength: 256, advanced: true },
  { name: 'introduction', label: 'Descripción', type: 'textarea', maxLength: 128, advanced: true },
  { name: 'remark', label: 'Observaciones', type: 'textarea', maxLength: 128, advanced: true },
]

export const companies: EntityConfig = {
  id: 'empresas',
  menuName: 'AllCompanyInfo',
  title: 'Empresas',
  description: 'Empresas y departamentos con su cuenta principal.',
  singular: 'empresa',
  gender: 'f',
  privileges: { create: [31], edit: [31], remove: [31] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'name'),
  list: {
    action: 'StandardCompanyAction_loadUserCompanys',
    query: { type: '1' },
    rp: 50,
    searchParam: 'name',
    searchPlaceholder: 'Texto a buscar',
    filters: [
      { param: 'types', label: 'Buscar por', type: 'select', default: '0', options: [{ value: '0', label: 'Todo' }, { value: '1', label: 'Nombre' }, { value: '2', label: 'Contacto' }, { value: '3', label: 'Teléfono' }, { value: '5', label: 'Operador' }] },
    ],
  },
  columns: [
    col('name', 'Nombre', 'name', { primary: true }),
    col('parentName', 'Departamento superior'),
    colMap('industryType', 'Industria', INDUSTRIA),
    col('accountName', 'Cuenta principal'),
    col('linkMan', 'Contacto'),
    col('linkPhone', 'Teléfono'),
    col('area', 'Zona'),
    colDateTime('updateTime', 'Actualizado'),
  ],
  fields,
  find: { action: 'StandardCompanyAction_findCompany', idParam: 'id', query: { type: 'edit' }, pick: (resp) => (resp.company ?? {}) as Row },
  save: {
    action: 'StandardCompanyAction_mergeCompany',
    encoding: 'json-field',
    build: (values, original, mode, initial) => {
      const base = defaultBuild(companies, values, original, mode, initial)
      if (mode === 'create') {
        base.encryptPwd = md5(String(values.password))
        base.accountID = base.abbreviation
      }
      delete base.password
      return base
    },
  },
  remove: {
    action: 'StandardCompanyAction_deleteCompany',
    idParam: 'id',
    blockedReason: (r) => (r.isMine === 1 ? 'Es tu propia empresa y no se puede borrar.' : undefined),
  },
  removeNote: 'Se verán afectadas sus flotas, vehículos y usuarios.',
  rowActions: [passwordAction({ idOf: (r) => str(r, 'accountID'), subject: 'la cuenta principal de la empresa' })],
}
