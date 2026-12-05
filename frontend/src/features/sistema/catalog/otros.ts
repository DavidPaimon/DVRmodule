import type { ListScreenDef, ScreenDef } from '../engine/types'
import { area, num, opts, sel, sw, text, secret } from './dsl'

const S = 'StandardServerAction_'
const str = (v: unknown) => String(v ?? '')
const yn = (v: unknown) => (v === true || v === 1 || v === '1' || v === 'true' ? 'Sí' : 'No')

const NAV_TYPES = opts(['0', 'Navegación'], ['1', 'Reportes'])

const navegacion: ListScreenDef = {
  kind: 'list',
  id: 'navegacion-personalizada',
  group: 'navegacion',
  title: 'Navegación personalizada',
  description: 'Menús propios que apuntan a páginas internas o externas.',
  keywords: ['menu', 'enlace', 'url'],
  list: {
    action: `${S}listCustomizeMenu`,
    params: { page: 1, rp: 200 },
    idKey: 'id',
    nameKey: 'menuName',
    noun: 'menú',
    columns: [
      { key: 'menuName', header: 'Nombre' },
      { key: 'menuDesc', header: 'Descripción' },
      { key: 'menuType', header: 'Tipo', render: (r) => NAV_TYPES.find((o) => o.value === str(r.menuType))?.label ?? '' },
      { key: 'menuUrl', header: 'Dirección' },
    ],
    form: [
      text('menuName', 'Nombre del menú', { required: true, maxLength: 32 }),
      text('menuKey', 'Clave única', { required: true, maxLength: 32, pattern: /^[A-Za-z0-9_-]+$/, patternMessage: 'Usa letras, números, guion o guion bajo.' }),
      sel('menuType', 'Tipo', NAV_TYPES, { required: true, default: '0' }),
      text('menuUrl', 'Dirección (URL)', { required: true, maxLength: 256 }),
      sel('menuShowLocation', 'Dónde se muestra', opts(['0', 'Cliente'], ['1', 'Web'], ['2', 'Cliente y web'], ['3', 'Terceros']), { required: true, default: '1' }),
      sel('menuOpenType', 'Cómo se abre', opts(['0', 'Ventana emergente'], ['1', 'Página nueva'], ['2', 'Dentro de la página']), { required: true, default: '1' }),
      text('menuDesc', 'Descripción', { maxLength: 32 }),
      num('menuSort', 'Orden en el menú', { min: 0, max: 999999 }),
      text('menuFatherName', 'Nombre del menú padre', { showIf: (v) => v.menuType === '1', maxLength: 32 }),
      text('menuFatherKey', 'Clave del menú padre', { showIf: (v) => v.menuType === '1', maxLength: 32, required: true }),
      sw('isAdminShow', 'Ocultar para el administrador'),
      sw('isMasterShow', 'Ocultar para la cuenta maestra'),
    ],
    saveAction: `${S}saveCustomizeMenu`,
    deleteAction: `${S}deleteMenu`,
    addLabel: 'Agregar menú',
  },
}

const autorizacion: ListScreenDef = {
  kind: 'list',
  id: 'autorizacion-usuarios',
  group: 'usuarios',
  title: 'Autorización de usuarios',
  description: 'Quién puede administrar y quién puede entrar a Sistema.',
  keywords: ['permisos', 'administrador', 'derechos'],
  list: {
    action: 'StandardUserAction_loadUsers',
    params: { type: 1, page: 1, rp: 200 },
    idKey: 'id',
    nameKey: 'account',
    noun: 'usuario',
    canAdd: false,
    filter: { key: 'name', label: 'Buscar por cuenta o nombre' },
    columns: [
      { key: 'account', header: 'Cuenta' },
      { key: 'name', header: 'Nombre' },
      { key: 'company', header: 'Empresa' },
      { key: 'adminPermission', header: 'Administra', render: (r) => yn(r.adminPermission) },
      { key: 'serverPermission', header: 'Accede a Sistema', render: (r) => yn(r.serverPermission) },
    ],
    form: [
      sw('adminPermission', 'Permiso de administrador'),
      sw('serverManagementPermission', 'Derechos de administración del servidor', {
        readKey: 'serverPermission',
        validate: (v, all) => (v && !all.adminPermission ? 'Para dar derechos de servidor hay que dar también permiso de administrador.' : undefined),
      }),
    ],
    saveAction: 'StandardUserAction_userAuthorize',
    saveQuery: (row) => ({ id: String(row?.id ?? '') }),
  },
}

const sesionesTerceros: ListScreenDef = {
  kind: 'list',
  id: 'sesiones-terceros',
  group: 'usuarios',
  title: 'Sesiones de terceros',
  description: 'Claves de acceso fijas para que otros sistemas usen la API sin iniciar sesión.',
  keywords: ['jsession', 'token', 'integracion', 'api'],
  list: {
    action: `${S}loadUserThirdSession`,
    params: { page: 1, rp: 200 },
    idKey: 'session',
    nameKey: 'userName',
    noun: 'sesión de tercero',
    canEdit: false,
    filter: { key: 'name', label: 'Buscar por usuario' },
    columns: [
      { key: 'userName', header: 'Usuario' },
      { key: 'session', header: 'Clave de acceso', secret: true },
    ],
    form: [num('id', 'Identificador de la cuenta', { required: true, min: 1 }), secret('userSession', 'Clave de acceso (hasta 32 caracteres)', { required: true, maxLength: 32 })],
    saveAction: 'StandardApiAction_saveUserSessionEx',
    deleteAction: 'StandardApiAction_delUserSession',
    deleteParam: 'userSession',
    addLabel: 'Agregar sesión',
    deleteWarning: 'Los sistemas que usen esta clave dejarán de tener acceso.',
  },
}

const enLinea: ListScreenDef = {
  kind: 'list',
  id: 'usuarios-en-linea',
  group: 'usuarios',
  title: 'Usuarios en línea',
  description: 'Sesiones de personas conectadas ahora. Se actualiza solo cada 30 segundos.',
  keywords: ['sesiones', 'conectados', 'cerrar sesion'],
  list: {
    action: 'StandardUserAction_getOnlineClientList',
    params: { page: 1, rp: 200 },
    idKey: 'sn',
    nameKey: 'ac',
    noun: 'sesión',
    pollMs: 30_000,
    filter: { key: 'name', label: 'Buscar por cuenta o nombre' },
    columns: [
      { key: 'ac', header: 'Cuenta' },
      { key: 'nm', header: 'Nombre' },
      { key: 'ip', header: 'Dirección IP' },
      { key: 'cn', header: 'Empresa' },
      { key: 'uts', header: 'Inicio de sesión' },
    ],
    deleteAction: 'StandardLoginAction_exitLogon',
    deleteParam: 'loginJsession',
    deleteLabel: 'Cerrar sesión',
    deleteWarning: 'La persona perderá su sesión y tendrá que volver a iniciar sesión. Si comparte cuenta con otras personas, también se les cerrará.',
  },
}

const LANG_TYPES = opts(['1', 'Chino'], ['2', 'Chino tradicional'], ['3', 'Inglés'])
const REST_PAGE = { page: 1, rp: 200 }

const idioma: ListScreenDef = {
  kind: 'list',
  id: 'idioma-personalizado',
  group: 'navegacion',
  title: 'Textos personalizados por idioma',
  description: 'Reemplaza textos de la interfaz sin tocar los archivos de idioma.',
  keywords: ['idioma', 'textos', 'traduccion'],
  list: {
    transport: 'rest',
    listPost: true,
    action: 'user/lang/customize/list',
    params: REST_PAGE,
    idKey: 'id',
    nameKey: 'newLangName',
    noun: 'texto personalizado',
    filter: { key: 'newLangName', label: 'Buscar por texto personalizado' },
    columns: [
      { key: 'langType', header: 'Idioma', render: (r) => LANG_TYPES.find((o) => o.value === str(r.langType))?.label ?? str(r.langType) },
      { key: 'newLangName', header: 'Texto personalizado' },
      { key: 'oldLangName', header: 'Texto original' },
    ],
    form: [
      sel('langType', 'Idioma', LANG_TYPES, { required: true, default: '3' }),
      text('langKey', 'Clave del texto original', { required: true, maxLength: 255 }),
      text('oldLangName', 'Texto original', { maxLength: 1024 }),
      area('newLangName', 'Texto personalizado', { required: true, maxLength: 1024 }),
    ],
    saveAction: 'user/lang/customize/merge',
    deleteAction: 'user/lang/customize/delete',
    deleteParam: 'id',
    addLabel: 'Agregar texto',
  },
}

const regiones: ListScreenDef = {
  kind: 'list',
  id: 'regiones',
  group: 'navegacion',
  title: 'Áreas administrativas',
  description: 'División administrativa para plataformas chinas (solo disponible con la plataforma en chino).',
  keywords: ['region', 'area', 'provincia'],
  list: {
    transport: 'rest',
    listPost: true,
    action: 'map_marker_region/list',
    params: REST_PAGE,
    idKey: 'id',
    nameKey: 'name',
    noun: 'área',
    columns: [
      { key: 'name', header: 'Nombre de la marca' },
      { key: 'areaName', header: 'Área administrativa' },
      { key: 'parentName', header: 'Zona padre' },
      { key: 'updateTime', header: 'Actualizado' },
    ],
    form: [
      text('name', 'Nombre de la marca', { required: true, maxLength: 100 }),
      text('areaName', 'Nombre del área administrativa', { required: true, maxLength: 64 }),
      text('code', 'Código del área', { maxLength: 100, help: 'Obligatorio solo al crear el área.' }),
      { key: 'parentId', label: 'Zona padre', type: 'select', remote: { action: 'map_marker_region/findAllMapRegion', listKey: 'data', value: 'id', label: 'areaName', rest: true } },
    ],
    saveAction: 'map_marker_region/merge',
    deleteAction: 'map_marker_region/delete',
    addLabel: 'Agregar área',
  },
}

const restaurar: ListScreenDef = {
  kind: 'list',
  id: 'vehiculos-eliminados',
  group: 'usuarios',
  title: 'Recuperar vehículos eliminados',
  description: 'Vehículos borrados que se pueden restaurar. La restauración se completa en el formulario de vehículos de Gestión.',
  keywords: ['restaurar', 'borrados', 'vehiculo'],
  list: {
    transport: 'rest',
    listPost: true,
    action: 'vehicleRestore/list',
    params: REST_PAGE,
    idKey: 'id',
    nameKey: 'vehiIdno',
    noun: 'vehículo eliminado',
    filter: { key: 'name', label: 'Buscar por placa' },
    columns: [
      { key: 'vehiIdno', header: 'Placa' },
      { key: 'updateStr', header: 'Eliminado el' },
    ],
  },
}

const dictCols = [
  { key: 'dataType', header: 'Categoría' },
  { key: 'dataCode', header: 'Código' },
  { key: 'dataValue', header: 'Valor' },
  { key: 'dataDesc', header: 'Descripción' },
  { key: 'updateTime', header: 'Actualizado' },
]

const paramsCustom: ListScreenDef = {
  kind: 'list',
  id: 'parametros-personalizados',
  group: 'mantenimiento',
  title: 'Parámetros personalizados del sistema',
  description: 'Diccionario de datos clave/valor de uso interno del fabricante.',
  keywords: ['diccionario', 'parametros'],
  list: {
    transport: 'rest',
    action: 'server/queryPage',
    params: { isCustom: 1, ...REST_PAGE },
    idKey: 'id',
    nameKey: 'dataCode',
    noun: 'parámetro',
    columns: dictCols,
    form: [
      text('dataType', 'Categoría', { required: true, maxLength: 50 }),
      text('dataCode', 'Código', { required: true, maxLength: 50 }),
      area('dataValue', 'Valor', { required: true, maxLength: 16383 }),
      area('dataDesc', 'Descripción', { maxLength: 1024 }),
    ],
    saveAction: 'server/mergeParam',
    saveParams: { status: 0 },
    deleteAction: 'server/delDataType',
    deleteInPath: true,
    addLabel: 'Agregar parámetro',
  },
}

const configCustom: ListScreenDef = {
  kind: 'list',
  id: 'config-personalizada',
  group: 'mantenimiento',
  title: 'Configuración personalizada del sistema',
  description: 'Pares de configuración de uso interno del fabricante.',
  keywords: ['configuracion', 'diccionario'],
  list: {
    transport: 'rest',
    action: 'server/queryConfigPage',
    params: REST_PAGE,
    idKey: 'id',
    nameKey: 'name',
    noun: 'configuración',
    columns: [
      { key: 'name', header: 'Nombre' },
      { key: 'configCode', header: 'Código' },
      { key: 'configValue', header: 'Valor' },
      { key: 'updateTime', header: 'Actualizado' },
    ],
    form: [text('name', 'Nombre', { maxLength: 32 }), text('configCode', 'Código', { required: true, maxLength: 50 }), sel('configValue', 'Valor', opts(['0', 'Desactivado (0)'], ['1', 'Activado (1)']), { required: true })],
    saveAction: 'server/mergeConfig',
    deleteAction: 'server/delConfig',
    deleteInPath: true,
    addLabel: 'Agregar configuración',
  },
}

const diccionario: ListScreenDef = {
  kind: 'list',
  id: 'parametros-servidor',
  group: 'mantenimiento',
  title: 'Parámetros del servidor (diccionario)',
  description: 'Categorías y valores del diccionario de datos. Cada categoría tiene sus propios ítems.',
  keywords: ['diccionario', 'categorias'],
  list: {
    transport: 'rest',
    action: 'server/queryPage',
    params: REST_PAGE,
    idKey: 'id',
    nameKey: 'dataType',
    noun: 'categoría',
    filter: { key: 'dataType', label: 'Buscar por categoría' },
    columns: [
      { key: 'dataType', header: 'Categoría' },
      { key: 'dataDesc', header: 'Descripción' },
      { key: 'updateTime', header: 'Actualizado' },
    ],
    form: [text('dataType', 'Categoría', { required: true, maxLength: 20 }), area('dataDesc', 'Descripción', { maxLength: 250 })],
    addAction: 'server/addDataType',
    saveAction: 'server/updateDataType',
    deleteAction: 'server/delDataType',
    deleteInPath: true,
    addLabel: 'Agregar categoría',
    child: {
      label: 'Ver ítems',
      def: (cat) => ({
        transport: 'rest',
        action: 'server/queryParamsList',
        params: { id: str(cat.id) },
        idKey: 'id',
        nameKey: 'dataCode',
        noun: 'ítem',
        columns: [
          { key: 'dataCode', header: 'Código' },
          { key: 'dataValue', header: 'Valor' },
          { key: 'dataDesc', header: 'Descripción' },
          { key: 'status', header: 'Habilitado', render: (r) => (Number(r.status) === 0 ? 'Sí' : 'No') },
        ],
        form: [
          text('dataCode', 'Código', { required: true, maxLength: 20 }),
          text('dataValue', 'Valor', { required: true, maxLength: 250 }),
          area('dataDesc', 'Descripción', { maxLength: 250 }),
          sw('status', 'Habilitado', { invert: true, default: true }),
        ],
        addAction: 'server/addDataCode',
        saveAction: 'server/updateDataCode',
        saveParams: { parentId: str(cat.id), dataType: str(cat.dataType) },
        deleteAction: 'server/delDataCode',
        deleteInPath: true,
        addLabel: 'Agregar ítem',
      }),
    },
  },
}

export const OTROS: ScreenDef[] = [
  navegacion,
  idioma,
  regiones,
  autorizacion,
  sesionesTerceros,
  enLinea,
  { kind: 'custom', custom: 'logs', id: 'registros', group: 'usuarios', title: 'Registros de operación', description: 'Qué hizo cada usuario y cuándo.', keywords: ['logs', 'auditoria', 'acciones', 'historial'] },
  restaurar,
  { kind: 'custom', custom: 'dbMaintenance', id: 'mantenimiento-bd', group: 'mantenimiento', title: 'Actualización de la base de datos', description: 'Estado de los índices y migraciones del CMS (solo lectura).', keywords: ['indice', 'migracion', 'base de datos'] },
  paramsCustom,
  configCustom,
  diccionario,
]
