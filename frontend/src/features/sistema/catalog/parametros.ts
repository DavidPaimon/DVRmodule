import type { FieldDef, ScreenDef, Values } from '../engine/types'
import { FLAG_LABELS } from './flagLabels'
import { area, flags, list, num, opts, secret, sel, sw, text } from './dsl'

const G = 'parametros'
const S = 'StandardServerAction_'
const str = (v: unknown) => String(v ?? '')
const dv = (x: unknown): string => (x && typeof x === 'object' ? str((x as Record<string, unknown>).dataValue) : str(x))

const hour = (key: string, label: string) => num(key, label, { min: 0, max: 23, unit: 'h', help: 'Hora del día (0 a 23) en que se envía.' })

const OSS_TYPES = opts(['1', 'Aliyun OSS'], ['2', 'Huawei OBS'], ['3', 'Tencent COS'], ['4', 'Baidu BOS'], ['5', 'Amazon S3'], ['6', 'China Mobile EOS'], ['7', 'China Telecom OOS'], ['8', 'Microsoft Azure Blob'])

const GEO = opts(
  ['default', 'Baidu (predeterminado)'], ['TTX', 'TTX'], ['AMAP', 'Autonavi (AMap)'], ['CMAP', 'CMAP'], ['BING', 'Bing'], ['GMAP', 'Google'], ['TIAN', 'Tianditu'], ['CARELAND', 'Careland'],
)
export { GEO }

const ossFields: FieldDef[] = [
  sw('enable', 'Usar almacenamiento de objetos'),
  sel('ossType', 'Proveedor', OSS_TYPES, { default: '1' }),
  text('bucket', 'Nombre del bucket', { maxLength: 128, required: true, showIf: (v) => Boolean(v.enable) }),
  secret('accessKey', 'Clave de acceso (AccessKey)', { maxLength: 128, showIf: (v) => Boolean(v.enable) && v.ossType !== '8' }),
  secret('privateKey', 'Clave privada (SecretKey)', { maxLength: 128, showIf: (v) => Boolean(v.enable) }),
  text('innerDomain', 'Dominio de intranet', { maxLength: 128, showIf: (v) => Boolean(v.enable) && v.ossType !== '5' }),
  text('outerDomain', 'Dominio de extranet', { maxLength: 128, showIf: (v) => Boolean(v.enable), validate: (val, all) => (all.enable && all.ossType !== '8' && !str(val).trim() ? 'Este dato es obligatorio.' : undefined) }),
  num('ordinaryDays', 'Conservar archivos normales', { min: 10, max: 2400, unit: 'días', required: true, default: 30, showIf: (v) => Boolean(v.enable) }),
  num('alarmDays', 'Conservar archivos de alarma', { min: 10, max: 2400, unit: 'días', required: true, default: 90, showIf: (v) => Boolean(v.enable) }),
]

export const PARAMETROS: ScreenDef[] = [
  {
    kind: 'settings',
    id: 'generales',
    group: G,
    title: 'Parámetros generales',
    description: 'Contraseñas por defecto, caducidad, puertos y reglas de la plataforma.',
    keywords: ['contrasena', 'caducidad', 'puerto', 'tts', 'filtro'],
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const [en = '0', exp = '', rem = ''] = str(raw.passwordModifyConfig).split(';')
        return { ...raw, pwdEnabled: en, pwdExpiry: exp, pwdReminder: rem }
      },
    },
    sections: [
      {
        id: 'contrasenas',
        title: 'Contraseñas',
        fields: [
          secret('vehiclePassword', 'Contraseña por defecto de empresas, usuarios y vehículos', { maxLength: 16, validate: (v) => (typeof v === 'string' && v !== '' && v.length < 4 ? 'Usa entre 4 y 16 caracteres.' : undefined) }),
          sw('pwdEnabled', 'Pedir cambio periódico de contraseña', { readKey: 'pwdEnabled' }),
          num('pwdExpiry', 'Caduca a los', { unit: 'días', min: 1, max: 9999, showIf: (v) => Boolean(v.pwdEnabled), required: true }),
          num('pwdReminder', 'Avisar con', { unit: 'días de anticipación', min: 1, max: 9999, showIf: (v) => Boolean(v.pwdEnabled), required: true, validate: (v, all) => (all.pwdEnabled && Number(v) >= Number(all.pwdExpiry) ? 'El aviso debe ser menor que los días de caducidad.' : undefined) }),
        ],
        save: {
          action: `${S}saveParamsConfigEx`,
          build: (v, changed) => ({
            ...(changed.has('vehiclePassword') ? { vehiclePassword: str(v.vehiclePassword) } : {}),
            passwordModifyConfig: `${v.pwdEnabled ? '1' : '0'};${v.pwdEnabled ? str(v.pwdExpiry) : ''};${v.pwdEnabled ? str(v.pwdReminder) : ''}`,
          }),
        },
      },
      {
        id: 'plataforma',
        title: 'Plataforma',
        fields: [
          num('webSendingPort', 'Puerto de envío web', { min: 0, max: 65535 }),
          text('httpsMapHttpPort', 'Mapeo de puertos HTTPS (ej. 6604:16604; 6605:16605)', { maxLength: 200, readKey: 'httpsMapHttpPort.dataValue' }),
          num('videoCloseTime', 'Cierre automático de la vista previa', { unit: 'segundos', min: 0, max: 9999999999 }),
          num('vehicleOnlineTime', 'Un vehículo se considera en línea tras', { unit: 'horas', min: 0, max: 99, readKey: 'vehicleOlTime' }),
          num('vehicleDriving', 'Y tras recorrer', { unit: 'km', min: 0, max: 9999999999, readKey: 'vehicleOlLicheng' }),
          sw('LimitEnable', 'Autorización por usuario de funciones 808'),
          text('accountWhitelist', 'Cuentas con permiso de TTS (identificadores separados por coma)', { maxLength: 2048 }),
          area('textContentLimit', 'Palabras filtradas en los textos enviados (separadas por «|»)', { maxLength: 2048 }),
        ],
        save: { action: `${S}saveParamsConfigEx`, confirm: 'Estos parámetros afectan a toda la plataforma y la pantalla se recargará. ¿Guardar?' },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'comunicaciones',
    group: G,
    title: 'Correo, llamadas y WeChat',
    description: 'Cuentas para enviar informes y avisos.',
    keywords: ['smtp', 'email', 'correo', 'wechat', 'aliyun', 'llamada'],
    sections: [
      {
        id: 'correo',
        title: 'Suscripciones de correo',
        description: 'Guarda los datos antes de probar. El envío de prueba aún no está disponible (usa un servicio del servidor que la pasarela no expone).',
        fields: [
          text('emailHost', 'Servidor SMTP', { maxLength: 32 }),
          num('emailPort', 'Puerto SMTP', { min: 1, max: 65535 }),
          list('emailAddress', 'Buzones de envío', { sep: ';', help: 'Cada buzón debe tener su código de autorización en el mismo orden.' }),
          secret('emailPassword', 'Códigos de autorización (en el mismo orden, separados por «;»)'),
          hour('emailDayReport', 'Hora del informe diario'),
          hour('emailWeekReport', 'Hora del informe semanal (lunes)'),
          hour('emailMonthReport', 'Hora del informe mensual (día 1)'),
        ],
        save: { action: `${S}saveWebChatConfig` },
      },
      {
        id: 'llamadas',
        title: 'Llamadas telefónicas (Aliyun Voice)',
        fields: [
          secret('alyCallAccessKeyId', 'AccessKey ID', { maxLength: 2048 }),
          secret('alyCallAccessKeySecret', 'AccessKey Secret', { maxLength: 2048 }),
          text('alyCallTemplateId', 'Plantilla de llamada', { maxLength: 2048 }),
        ],
        save: { action: `${S}saveWebChatConfig` },
      },
      {
        id: 'wechat',
        title: 'WeChat (informes de seguridad)',
        fields: [
          text('wxProgramAppId', 'AppID del mini programa', { maxLength: 60 }),
          secret('wxProgramAppSecret', 'AppSecret del mini programa', { maxLength: 60 }),
          text('appId', 'AppID de la cuenta', { maxLength: 60 }),
          secret('appSecret', 'AppSecret de la cuenta', { maxLength: 60 }),
          text('templateId', 'Plantilla de alarmas', { maxLength: 60 }),
          text('templateIdByReport', 'Plantilla de informes', { maxLength: 60 }),
          text('templateIdByInspect', 'Plantilla de inspecciones', { maxLength: 60 }),
        ],
        save: { action: `${S}saveWebChatConfig` },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'oss',
    group: G,
    title: 'Almacenamiento de objetos (OSS)',
    description: 'Dónde se guardan las evidencias y adjuntos de alarma, y cuántos días se conservan.',
    keywords: ['bucket', 'aws', 's3', 'aliyun', 'evidencias'],
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const p = dv(raw.alyossconf).split('|')
        const on = p.length > 1
        return { enable: on ? '1' : '0', ossType: p[0], bucket: p[1], accessKey: p[2], privateKey: p[3], innerDomain: p[4], outerDomain: p[5], ordinaryDays: p[6], alarmDays: p[7] }
      },
    },
    sections: [
      {
        id: 'oss',
        title: 'Proveedor y retención',
        fields: ossFields,
        save: {
          action: `${S}saveStorageConfig`,
          confirm: 'Cambiar el almacenamiento afecta a dónde se guardan y se buscan las evidencias nuevas. ¿Guardar?',
          build: (v, changed) => ({
            alyossconf: v.enable
              ? [v.ossType, v.bucket, changed.has('accessKey') ? v.accessKey : '', changed.has('privateKey') ? v.privateKey : '', v.innerDomain, v.outerDomain, v.ordinaryDays, v.alarmDays].map(str).join('|')
              : '0',
          }),
        },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'claves-terceros',
    group: G,
    title: 'Claves de terceros',
    description: 'Clima, lectura de documentos (OCR) y proveedores de tarjetas SIM.',
    keywords: ['clima', 'ocr', 'baidu', 'sim', 'weather'],
    sections: [
      {
        id: 'clave-terceros',
        title: 'Claves de servicios externos',
        fields: [
          sw('weatherPaid', 'Edición comercial del servicio de clima'),
          secret('weatherKey', 'Clave del servicio de clima', { maxLength: 2048 }),
          secret('baiduorcAppId', 'Baidu OCR: AppID', { maxLength: 2048 }),
          secret('baiduorcClientId', 'Baidu OCR: ClientID', { maxLength: 2048 }),
          secret('baiduorcClientSecret', 'Baidu OCR: ClientSecret', { maxLength: 2048 }),
          secret('cqjdApikey', 'Proveedor de SIM A: clave de API', { maxLength: 200 }),
          secret('cqjdPwd', 'Proveedor de SIM A: contraseña', { maxLength: 200 }),
          secret('szzyToken', 'Proveedor de SIM B: token', { maxLength: 200 }),
        ],
        save: { action: `${S}saveThirdPartyKeyConfig` },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'config-905',
    group: G,
    title: 'Configuración 905',
    description: 'Horas pico y turnos para plataformas 905 (solo China).',
    keywords: ['905', 'pico', 'turno'],
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ peak: dv(raw.peak), whiteEvening: dv(raw.whiteEvening) }) },
    sections: [
      {
        id: 'turnos',
        title: 'Horarios',
        fields: [
          list('peak', 'Horas pico de operación (HH:mm - HH:mm)', { sep: ';' }),
          list('whiteEvening', 'Turnos de día y tarde (HH:mm - HH:mm)', { sep: ';' }),
        ],
        save: { action: `${S}saveParameter905Config` },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'volquetas',
    group: G,
    title: 'Volquetas (muck)',
    description: 'Criterios del juez de volquetas (solo China).',
    keywords: ['dirttruck', 'muck', 'elevador'],
    sections: [{ id: 'volquetas', title: 'Criterios', fields: [flags('dirtyManagement', 'Criterios activos', FLAG_LABELS.dirtyManagement ?? [])], save: { action: `${S}saveMuckFunctionConfig` } }],
  },
  {
    kind: 'settings',
    id: 'lista-blanca-ip',
    group: G,
    title: 'Lista blanca de IP',
    description: 'Limita el acceso al inicio de sesión y a la API a ciertas direcciones.',
    keywords: ['whitelist', 'acceso', 'ip'],
    sections: [
      {
        id: 'lista-blanca',
        title: 'Control de acceso por IP',
        fields: [
          sw('enable', 'Activar la lista blanca', { readKey: 'whiteEnable' }),
          area('ipList', 'Direcciones permitidas (una por línea)', { maxLength: 4000, readKey: 'whiteList' }),
        ],
        save: { action: `${S}saveWhiteConfig`, confirm: 'Si activas la lista y tu propia IP no está en ella, perderás el acceso. ¿Guardar?' },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'sms',
    group: G,
    title: 'Mensajes SMS',
    description: 'Proveedor para enviar alarmas por mensaje de texto.',
    keywords: ['sms', 'aliyun', 'amazon', 'aws'],
    sections: [
      {
        id: 'sms',
        title: 'Proveedor de SMS',
        description: 'Guarda los datos antes de probar. El envío de prueba aún no está disponible.',
        fields: [
          sel('smsProvider', 'Proveedor', opts(['0', 'Alibaba Cloud SMS'], ['1', 'Amazon SMS']), { required: true, default: '0', saveKey: 'SMSType' }),
          secret('alySmsAccessKeyID', 'Alibaba: AccessKey ID', { maxLength: 200, showIf: (v) => v.smsProvider === '0' }),
          secret('alySmsAccessKeySecret', 'Alibaba: AccessKey Secret', { maxLength: 200, showIf: (v) => v.smsProvider === '0' }),
          text('alySmsRegionId', 'Alibaba: región', { default: 'cn-hangzhou', showIf: (v) => v.smsProvider === '0' }),
          text('alySmsSignName', 'Alibaba: firma', { showIf: (v) => v.smsProvider === '0' }),
          text('alySmsTemplateID', 'Alibaba: plantilla de alarma', { showIf: (v) => v.smsProvider === '0' }),
          sw('alySmsNotLimit20', 'Alibaba: quitar el límite de 20 caracteres por parámetro', { showIf: (v) => v.smsProvider === '0' }),
          secret('awsSmsAccessKeyID', 'Amazon: AccessKey ID', { maxLength: 200, showIf: (v) => v.smsProvider === '1' }),
          secret('awsSmsAccessKeySecret', 'Amazon: AccessKey Secret', { maxLength: 200, showIf: (v) => v.smsProvider === '1' }),
          text('awsSmsRegion', 'Amazon: región', { default: 'us-east-2', showIf: (v) => v.smsProvider === '1' }),
        ],
        save: { action: `${S}mergeSMSConfig` },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'limite-via',
    group: G,
    title: 'Límite de velocidad por vía (Aliyun IoT)',
    description: 'Conexión al servicio chino de grados de vía.',
    keywords: ['aliyun', 'iot', 'via', 'velocidad'],
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const p = dv(raw.roadLevelConfig).split('|')
        const keys = ['platformCode', 'endpoint', 'regionId', 'accessId', 'accessKey', 'projectName', 'rolearn', 'devstatusTopicName', 'alarmTopicName', 'subId']
        return Object.fromEntries(keys.map((k, i) => [k, p[i]]))
      },
    },
    sections: [
      {
        id: 'iot',
        title: 'Conexión',
        fields: [
          text('platformCode', 'Código de plataforma', { required: true, maxLength: 100 }),
          text('endpoint', 'Endpoint', { required: true, maxLength: 100 }),
          text('regionId', 'Región', { required: true, maxLength: 100, default: 'cn-hangzhou' }),
          text('accessId', 'AccessID', { required: true, maxLength: 100 }),
          secret('accessKey', 'AccessKey', { maxLength: 100 }),
          text('projectName', 'Proyecto', { required: true, maxLength: 100 }),
          text('rolearn', 'Rol (ARN)', { required: true, maxLength: 100 }),
          text('devstatusTopicName', 'Tema de estado de equipos', { required: true, maxLength: 100 }),
          text('alarmTopicName', 'Tema de alarmas', { required: true, maxLength: 100 }),
          text('subId', 'Suscripción', { required: true, maxLength: 100 }),
        ],
        save: {
          action: `${S}saveRoadLevelConfig`,
          build: (v, changed) => ({
            roadLevelConfig: ['platformCode', 'endpoint', 'regionId', 'accessId', 'accessKey', 'projectName', 'rolearn', 'devstatusTopicName', 'alarmTopicName', 'subId'].map((k) => (k === 'accessKey' && !changed.has(k) ? '' : str(v[k]))).join('|'),
          }),
        },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'dominio-ip',
    group: G,
    title: 'Dominio y dirección IP',
    description: 'Lista de dominios asociados a direcciones IP.',
    keywords: ['dominio', 'dns', 'ip'],
    sections: [
      {
        id: 'dominio-ip',
        title: 'Asociaciones',
        fields: [
          sw('enable', 'Activar', { readKey: 'bindDomainNameIpEnable' }),
          area('list', 'Dominios e IP (uno por línea)', { maxLength: 4000, readKey: 'bindDomainNameIpList' }),
        ],
        save: { action: `${S}saveBindDomainNameIpConfig` },
      },
    ],
  },
]
