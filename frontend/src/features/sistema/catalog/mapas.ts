import type { ListScreenDef, ScreenDef, Values } from '../engine/types'
import { flags, num, port, secret, sel, sw, text, host } from './dsl'
import { GEO } from './parametros'

const S = 'StandardServerAction_'
const str = (v: unknown) => String(v ?? '')
const dv = (x: unknown): string => (x && typeof x === 'object' ? str((x as Record<string, unknown>).dataValue) : str(x))

export const MAP_NAMES = ['Baidu', 'Google', 'Bing', 'Autonavi', 'Baidu sin conexión', 'Google sin conexión', 'Careland', 'MapInfo', 'OpenStreetMap', 'Google (segunda clave)', 'Tianditu', 'Mapa 3D', 'BNMap']

/** El CMS guarda un bitmask de mapas OCULTOS («protección»); en pantalla se muestran los habilitados. */
export const shieldToFlags = (mask: number): string => MAP_NAMES.map((_, i) => ((mask >> i) & 1 ? '0' : '1')).join('')
export const flagsToShield = (bits: string): number => MAP_NAMES.reduce((m, _, i) => (bits[i] === '1' ? m : m | (1 << i)), 0)

const mapKeyTypes: Record<string, string> = { '1': 'Google', '2': 'Baidu', '3': 'Google (servidor)', '4': 'Baidu (servidor)', '5': 'Autonavi (servidor)', '6': 'Autonavi', '7': 'Bing', '12': 'SiWei', '18': 'Tianditu', '19': 'TTX', '20': 'Careland', '21': 'TomTom' }

const claves: ListScreenDef = {
  kind: 'list',
  id: 'claves-mapa',
  group: 'mapas',
  title: 'Claves de mapa',
  description: 'Claves de cada proveedor de mapas. Los valores se muestran ocultos y solo se envían si los cambias.',
  keywords: ['google', 'baidu', 'bing', 'clave', 'api key'],
  list: {
    action: `${S}getMapKeyConfigList`,
    idKey: 'keyType',
    nameKey: 'keyName',
    noun: 'clave de mapa',
    canAdd: false,
    columns: [
      { key: 'keyName', header: 'Proveedor', render: (r) => str(r.keyName) || mapKeyTypes[str(r.keyType)] || `Tipo ${str(r.keyType)}` },
      { key: 'key', header: 'Clave', secret: true },
    ],
    form: [secret('key', 'Clave (varias separadas por coma)', { maxLength: 1000, required: true })],
    saveAction: `${S}saveKeys`,
  },
}

export const MAPAS: ScreenDef[] = [
  claves,
  {
    kind: 'settings',
    id: 'mapas-habilitados',
    group: 'mapas',
    title: 'Mapas habilitados',
    description: 'Proveedores de mapa que ofrece el selector, centro y zoom por defecto.',
    keywords: ['proveedor', 'centro', 'zoom', 'proteccion'],
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const shield = raw.shield as { maps?: number | string } | undefined
        return { ...raw, maps: shieldToFlags(Number(shield?.maps ?? 0)), mapCenter: dv(raw.mapCenter), mapZoom: dv(raw.mapZoom) }
      },
    },
    sections: [
      {
        id: 'mapas',
        title: 'Proveedores y vista inicial',
        description: 'El servidor guarda una máscara de mapas protegidos (ocultos): cada casilla marcada allí es un mapa que aquí aparece desactivado.',
        fields: [
          flags('maps', 'Mapas disponibles', MAP_NAMES, {
            validate: (v) => {
              const m = flagsToShield(String(v))
              if ((m & 2045) === 2045) return 'Deja al menos uno de estos tipos de mapa activado.'
              if ((m & 1917) === 1917) return 'No puedes dejar activado solo el mapa MapInfo.'
              return undefined
            },
          }),
          text('mapCenter', 'Centro por defecto (latitud, longitud)', { pattern: /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/, patternMessage: 'Escribe «latitud, longitud» con números.' }),
          num('mapZoom', 'Zoom inicial', { min: 1, max: 22 }),
          // Interfaz SiWei: desactivada en la pantalla del CMS (`&& false`), pero el servidor recibe sus valores; se conservan tal cual.
          text('roadInfoUid', 'roadInfoUid', { showIf: () => false }),
          text('roadInfoUrl', 'roadInfoUrl', { showIf: () => false }),
          text('speedLimitUid', 'speedLimitUid', { showIf: () => false }),
          text('speedLimitUrl', 'speedLimitUrl', { showIf: () => false }),
        ],
        save: {
          action: `${S}saveMapConfig`,
          confirm: 'La lista de mapas cambia para todos los usuarios y la pantalla se recargará. ¿Guardar?',
          build: (v) => ({
            map: flagsToShield(String(v.maps)),
            mapCenterData: { mapCenter: str(v.mapCenter), mapZoom: str(v.mapZoom) },
            roadInfoData: { roadInfoUrl: str(v.roadInfoUrl), roadInfoUid: str(v.roadInfoUid), speedLimitUrl: str(v.speedLimitUrl), speedLimitUid: str(v.speedLimitUid) },
          }),
        },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'geocodificador',
    group: 'mapas',
    title: 'Resolución de direcciones',
    description: 'Cómo se convierten las coordenadas en direcciones de calle en toda la plataforma.',
    keywords: ['geocoder', 'direcciones', 'calle', 'openstreetmap'],
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ ...raw, maxAnalysis: (raw.otherSetting as Record<string, unknown> | undefined)?.maxAnalysis }) },
    sections: [
      {
        id: 'geocodificador',
        title: 'Proveedor',
        fields: [
          num('maxAnalysis', 'Máximo de puntos GPS por consulta (0 = sin límite)', { min: 0, max: 100000 }),
          sw('geoCoderIsEnable', 'Usar un proveedor de direcciones'),
          sel('useGeoCoderType', 'Proveedor', GEO, { default: 'default', showIf: (v) => Boolean(v.geoCoderIsEnable), validate: (v, all) => (all.geoCoderIsEnable && !str(v) ? 'Elige un proveedor.' : undefined) }),
          text('cti', 'URL de CTI', { showIf: (v) => Boolean(v.geoCoderIsEnable) && v.useGeoCoderType === 'CTI', validate: (v, all) => (all.useGeoCoderType === 'CTI' && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) }),
          text('situo', 'URL de SITUO', { showIf: (v) => Boolean(v.geoCoderIsEnable) && v.useGeoCoderType === 'SITUO', validate: (v, all) => (all.useGeoCoderType === 'SITUO' && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) }),
          host('lanip', 'Servidor propio: dirección local', { required: true }),
          host('clientIp', 'Servidor propio: IP pública 1', { required: true }),
          host('clientIp2', 'Servidor propio: IP pública 2'),
          host('clientIp3', 'Servidor propio: IP pública 3'),
          port('clientPort', 'Servidor propio: puerto'),
        ],
        save: {
          action: `${S}saveGeoCoderConfig`,
          confirm: 'Cambiar el proveedor afecta las direcciones que ve toda la plataforma. ¿Guardar?',
          build: (v) => ({
            maxAnalysis: str(v.maxAnalysis),
            geoCoderData: { geoCoderIsEnable: v.geoCoderIsEnable ? 1 : 0, useGeoCoderType: str(v.useGeoCoderType), cti: str(v.cti), situo: str(v.situo) },
            webGeoCoderData: { lanip: str(v.lanip), clientIp: str(v.clientIp), clientIp2: str(v.clientIp2), clientIp3: str(v.clientIp3), clientPort: str(v.clientPort) },
          }),
        },
      },
    ],
  },
]
