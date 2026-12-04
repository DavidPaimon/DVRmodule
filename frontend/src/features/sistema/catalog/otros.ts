import type { ListScreenDef, ScreenDef } from '../engine/types'
import { num, opts, sel, sw, text, secret } from './dsl'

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
      text('menuName', 'Nombre del menú', { required: true, maxLength: 64 }),
      text('menuKey', 'Clave única', { required: true, maxLength: 64, pattern: /^[A-Za-z0-9_-]+$/, patternMessage: 'Usa letras, números, guion o guion bajo.' }),
      sel('menuType', 'Tipo', NAV_TYPES, { required: true, default: '0' }),
      text('menuUrl', 'Dirección (URL)', { required: true, maxLength: 512 }),
      sel('menuShowLocation', 'Dónde se muestra', opts(['0', 'Cliente'], ['1', 'Web'], ['2', 'Cliente y web'], ['3', 'Terceros']), { required: true, default: '1' }),
      sel('menuOpenType', 'Cómo se abre', opts(['0', 'Ventana emergente'], ['1', 'Página nueva'], ['2', 'Dentro de la página']), { required: true, default: '1' }),
      text('menuDesc', 'Descripción', { maxLength: 255 }),
      num('menuSort', 'Orden en el menú', { min: 0 }),
      text('menuFatherName', 'Nombre del menú padre', { showIf: (v) => v.menuType === '1', maxLength: 64 }),
      text('menuFatherKey', 'Clave del menú padre', { showIf: (v) => v.menuType === '1', maxLength: 64, required: true }),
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

const blocked = (id: string, group: string, title: string, description: string, reason: string, keywords: string[] = []): ScreenDef => ({ kind: 'blocked', id, group, title, description, reason, keywords })

export const OTROS: ScreenDef[] = [
  navegacion,
  blocked('idioma-personalizado', 'navegacion', 'Textos personalizados por idioma', 'Reemplaza textos de la interfaz sin tocar los archivos de idioma.', 'Usa un servicio REST (/user/lang/customize/*) que la pasarela actual no expone. Requiere un router nuevo en el backend.', ['idioma', 'textos']),
  blocked('regiones', 'navegacion', 'Áreas administrativas', 'División administrativa para plataformas chinas.', 'Solo aplica a instalaciones en chino y usa un servicio REST (/map_marker_region/*) no expuesto. No se clona.', ['region', 'area']),
  autorizacion,
  sesionesTerceros,
  enLinea,
  { kind: 'custom', custom: 'logs', id: 'registros', group: 'usuarios', title: 'Registros de operación', description: 'Qué hizo cada usuario y cuándo.', keywords: ['logs', 'auditoria', 'acciones', 'historial'] },
  blocked('vehiculos-eliminados', 'usuarios', 'Recuperar vehículos eliminados', 'Restaura un vehículo borrado por error.', 'Usa un servicio REST (/vehicleRestore/list) que la pasarela actual no expone y su respuesta no está verificada.', ['restaurar', 'borrados']),
  { kind: 'custom', custom: 'dbMaintenance', id: 'mantenimiento-bd', group: 'mantenimiento', title: 'Actualización de la base de datos', description: 'Estado de los índices y migraciones del CMS (solo lectura).', keywords: ['indice', 'migracion', 'base de datos'] },
  blocked('parametros-personalizados', 'mantenimiento', 'Parámetros personalizados del sistema', 'Diccionario de datos clave/valor para uso interno.', 'Uso interno del fabricante (solo con cookie urlTtx) y servicio REST (/server/*) no expuesto.', ['diccionario']),
  blocked('config-personalizada', 'mantenimiento', 'Configuración personalizada del sistema', 'Pares de configuración para uso interno.', 'Uso interno del fabricante (solo con cookie urlTtx) y servicio REST (/server/*) no expuesto.', ['diccionario']),
  blocked('parametros-servidor', 'mantenimiento', 'Parámetros del servidor (diccionario)', 'Categorías y valores del diccionario de datos.', 'Uso interno del fabricante y servicio REST (/server/*) sin verificar en producción.', ['diccionario']),
]
