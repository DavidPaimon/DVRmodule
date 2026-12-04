import type { ListScreenDef, ScreenDef, Values } from '../engine/types'
import type { FieldDef } from '../engine/types'
import { host, num, port, ro, text } from './dsl'

const G = 'servidores'
const S = 'StandardServerAction_'

const net = (extra: FieldDef[] = []): FieldDef[] => [
  text('name', 'Nombre', { required: true, maxLength: 32 }),
  text('idno', 'Número de identificación', { required: true, maxLength: 32, pattern: /^[A-Za-z0-9]+$/, patternMessage: 'Solo letras y números.' }),
  host('lanip', 'Dirección en la red local', { required: true }),
  host('deviceIp', 'IP pública para equipos 1', { required: true }),
  host('deviceIp2', 'IP pública para equipos 2', { required: true }),
  port('devicePort', 'Puerto para equipos'),
  host('clientIp', 'IP pública para clientes 1', { required: true }),
  host('clientIp2', 'IP pública para clientes 2', { required: true }),
  host('clientIp3', 'IP pública para clientes 3'),
  port('clientPort', 'Puerto para clientes'),
  ...extra,
]

const online = (r: Record<string, unknown>) => (r.svrSession ? 'En línea' : 'Sin conexión')

function serverList(id: string, title: string, svrtype: number, extra: FieldDef[] = [], description?: string): ListScreenDef {
  return {
    kind: 'list',
    id,
    group: G,
    title,
    description,
    keywords: ['servidor', 'ip', 'puerto', 'gateway'],
    list: {
      action: `${S}standardServerList`,
      params: { svrtype, page: 1, rp: 200 },
      idKey: 'idno',
      nameKey: 'name',
      noun: 'servidor',
      columns: [
        { key: 'name', header: 'Nombre' },
        { key: 'idno', header: 'Número' },
        { key: 'status', header: 'Estado', render: online },
        { key: 'lanip', header: 'Red local' },
        { key: 'deviceIp', header: 'IP para equipos' },
        { key: 'devicePort', header: 'Puerto equipos' },
        { key: 'clientIp', header: 'IP para clientes' },
        { key: 'clientPort', header: 'Puerto clientes' },
      ],
      form: net(extra),
      addAction: `${S}add`,
      saveAction: `${S}save`,
      saveParams: { svrtype },
      deleteAction: `${S}delete`,
      deleteParam: 'idno',
      addLabel: 'Agregar servidor',
      deleteWarning: 'Si el servidor está en uso, los equipos conectados a él dejarán de comunicarse.',
    },
  }
}

const offline = (def: number, label: string) => num('offlineTimeout', label, { min: 1, max: 86400, unit: 's', default: def })

const loginPick = (raw: Record<string, unknown>): Values => ({ ...raw, status: raw.status ? 'En línea' : 'Sin conexión' })

export const SERVIDORES: ScreenDef[] = [
  { kind: 'custom', custom: 'overview', id: 'resumen', group: G, title: 'Resumen de servidores', description: 'Cuántos servidores hay de cada tipo y cuántos están en línea.', keywords: ['estado', 'login', 'gateway'] },
  {
    kind: 'settings',
    id: 'login',
    group: G,
    title: 'Servidor de inicio de sesión',
    description: 'Direcciones públicas a las que se conectan los equipos y los clientes.',
    keywords: ['ip', 'puerto', 'lan', 'wan'],
    load: { action: `${S}loginGet`, pick: loginPick },
    sections: [
      {
        id: 'direcciones',
        title: 'Direcciones y puertos',
        description: 'Cambiar estos datos hace que los equipos y los clientes se reconecten a otra dirección. Verifica que sea alcanzable antes de guardar.',
        fields: [
          ro('status', 'Estado'),
          host('lanAddress', 'Dirección en la red local', { required: true, saveKey: 'lanip' }),
          host('deviceIp', 'IP pública para equipos 1', { required: true }),
          host('deviceIp2', 'IP pública para equipos 2', { required: true }),
          port('devicePort', 'Puerto para equipos'),
          host('clientIp', 'IP pública para clientes 1', { required: true }),
          host('clientIp2', 'IP pública para clientes 2', { required: true }),
          host('clientIp3', 'IP pública para clientes 3', { help: 'Si lo dejas vacío se usa la IP pública 2.' }),
          port('clientPort', 'Puerto para clientes', {
            validate: (v, all) => (String(v) !== '' && String(v) === String(all.devicePort) ? 'El puerto de clientes debe ser distinto del de equipos.' : undefined),
          }),
        ],
        save: {
          action: `${S}loginSave`,
          confirm: 'Los equipos y clientes se reconectarán a las direcciones nuevas. Si alguna es incorrecta quedarán sin conexión. ¿Guardar de todos modos?',
          build: (v) => ({
            lanip: String(v.lanAddress),
            deviceIp: String(v.deviceIp),
            deviceIp2: String(v.deviceIp2),
            devicePort: Number(v.devicePort),
            clientIp: String(v.clientIp),
            clientIp2: String(v.clientIp2),
            clientIp3: String(v.clientIp3 || v.clientIp2),
            clientPort: Number(v.clientPort),
          }),
        },
      },
    ],
  },
  serverList('gateway', 'Servidores gateway', 2, [offline(180, 'Tiempo sin conexión del equipo')], 'Reciben la conexión de los equipos (MDVR).'),
  serverList('usuarios', 'Servidores de usuarios', 4, [offline(60, 'Tiempo sin conexión')]),
  serverList('media', 'Servidores de medios', 3, [
    offline(60, 'Tiempo sin conexión'),
    text('clientPortOther', 'Puertos adicionales para clientes', { maxLength: 128 }),
    text('device1078Port', 'Puerto de equipos 1078', { required: true, maxLength: 64 }),
    text('authorizeCode', 'Clave de la empresa', { maxLength: 64 }),
  ]),
  serverList('datos', 'Servidores de datos', 13, [num('offlineTimeout', 'Tiempo de espera', { min: 1, max: 86400, unit: 's', default: 60, saveKey: 'timeOut' })]),
  serverList('almacenamiento', 'Servidores de almacenamiento', 5, [offline(60, 'Tiempo sin conexión')], 'Solo existen si tu licencia incluye almacenamiento.'),
  serverList('descarga', 'Servidores de descarga', 7, [offline(60, 'Tiempo sin conexión'), num('area', 'Estación de descarga (identificador)', { required: true, min: 0 })], 'Solo existen si tu licencia incluye descarga automática.'),
  serverList('analisis', 'Servidores de análisis', 100, [offline(60, 'Tiempo sin conexión')]),
  {
    kind: 'list',
    id: 'estaciones',
    group: G,
    title: 'Estaciones de descarga',
    description: 'Puntos Wi-Fi donde los equipos descargan automáticamente.',
    keywords: ['ssid', 'wifi', 'descarga'],
    list: {
      action: `${S}standardStationList`,
      params: { page: 1, rp: 200 },
      idKey: 'id',
      nameKey: 'name',
      noun: 'estación',
      columns: [
        { key: 'name', header: 'Nombre' },
        { key: 'ssid', header: 'Red Wi-Fi (SSID)' },
      ],
      form: [text('name', 'Nombre', { required: true, maxLength: 64 }), text('ssid', 'Red Wi-Fi (SSID)', { required: true, maxLength: 64 })],
      addAction: `${S}addStation`,
      saveAction: `${S}saveStation`,
      saveParams: { type: 2 },
      deleteAction: `${S}deleteStation`,
      addLabel: 'Agregar estación',
    },
  },
  {
    kind: 'custom',
    custom: 'oneClickIp',
    id: 'ip-un-clic',
    group: G,
    title: 'IP del servidor en un clic',
    description: 'Detecta las IP de este servidor y reemplaza las direcciones de inicio de sesión.',
    keywords: ['ip', 'detectar', 'instalacion'],
  },
  { kind: 'blocked', id: 'recursos', group: G, title: 'Uso de recursos del servidor', description: 'CPU, memoria e hilos por servidor.', reason: 'La consulta de recursos (loadServerResourceUsage) no tiene estructura de respuesta verificada. Se habilitará cuando se confirme contra el CMS.', keywords: ['cpu', 'memoria'] },
  { kind: 'blocked', id: 'transmision', group: G, title: 'Información de la transmisión', description: 'Vehículos y usuarios conectados a un servidor de medios.', reason: 'Usa un servicio REST (/server/stream/*) que la pasarela actual no expone. Requiere un router nuevo en el backend.', keywords: ['streaming', 'media'] },
  { kind: 'blocked', id: 'config-almacenamiento', group: G, title: 'Configuración de almacenamiento', description: 'Discos y retención de un servidor de almacenamiento o de medios.', reason: 'Se lee y escribe mediante comandos hacia el servidor C++ (getUrl 38/40) cuya respuesta no está verificada. Pendiente de confirmar antes de habilitar escritura.', keywords: ['disco', 'retencion'] },
]
