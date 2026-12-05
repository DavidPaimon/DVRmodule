import { restRead, restWrite } from '../engine/api'
import type { FieldDef, PairRowLike, ScreenDef, Secrets, Values } from '../engine/types'
import { FLAG_LABELS } from './flagLabels'
import { area, flags, list, num, opts, secret, sel, sw, text } from './dsl'

const G = 'parametros'
const S = 'StandardServerAction_'
const str = (v: unknown) => String(v ?? '')
const dv = (x: unknown): string => (x && typeof x === 'object' ? str((x as Record<string, unknown>).dataValue) : str(x))
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const flag = (v: unknown) => (v ? '1' : '0')

const hour = (key: string, label: string, o: Partial<FieldDef> = {}) => num(key, label, { min: 3, max: 23, unit: 'h', help: 'Hora del día (3 a 23).', ...o })

const OSS_TYPES = opts(['1', 'Aliyun OSS'], ['2', 'Huawei OBS'], ['3', 'Tencent COS'], ['4', 'Baidu BOS'], ['5', 'Amazon S3'], ['6', 'China Mobile EOS'], ['7', 'China Telecom OOS'], ['8', 'Microsoft Azure Blob'])

// Opciones de js/geoCoderConfig.js; CTI y SITUO solo existen en instalaciones con geocodificación a medida.
export const GEO = opts(
  ['default', 'Baidu (predeterminado)'], ['TTX', 'TTX'], ['TTX(Global)', 'TTX global'], ['TTX(Asia)', 'TTX Asia'], ['TTX(Europe)', 'TTX Europa'], ['TTX(Africa)', 'TTX África'],
  ['TTX(America)', 'TTX América'], ['TTX(Oceania)', 'TTX Oceanía'], ['TTX(Singapore)', 'TTX Singapur'], ['TTX(Hongkong)', 'TTX Hong Kong'], ['TTX(Usa)', 'TTX Estados Unidos'],
  ['AMAP', 'Autonavi (AMap)'], ['CMAP', 'CMAP'], ['BING', 'Bing'], ['GMAP', 'Google'], ['TIAN', 'Tianditu'], ['CARELAND', 'Careland'], ['openstreetmap', 'OpenStreetMap'], ['CTI', 'CTI (a medida)'], ['SITUO', 'SITUO (a medida)'],
)

const IMAGE = { accept: ['gif', 'jpg', 'jpeg', 'bmp', 'png'], maxBytes: 2 * 1024 * 1024, uploadAction: 'WebuploaderAction_uploadImgV1Ex', uploadQuery: { path: 'playerBackgroundImg', fileName: 'playerBackground' } }

const EMAIL_RE = /^[^\s@;]+@[^\s@;]+\.[^\s@;]+$/

const ossPick = (raw: Record<string, unknown>): Values => {
  const p = str(obj(raw.alyossconf).alyossconf).split('|')
  const inner = p[4]
  const outer = p[5]
  return {
    enable: p.length > 1 && p[0] !== '0' ? '1' : '0',
    ossType: p[0] && p[0] !== '0' ? p[0] : '1',
    bucket: p[1],
    accessKey: p[2],
    privateKey: p[3],
    innerDomain: inner || outer,
    outerDomain: outer || inner,
    ordinaryDays: p[6] || '180',
    alarmDays: p[7] || '180',
  }
}

const ossFields: FieldDef[] = [
  sw('enable', 'Usar almacenamiento de objetos'),
  sel('ossType', 'Proveedor', OSS_TYPES, { default: '1', required: true }),
  text('bucket', 'Nombre del bucket', { maxLength: 128, validate: (v, all) => (all.enable && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) }),
  secret('accessKey', 'Clave de acceso (AccessKey)', { maxLength: 128, showIf: (v) => v.ossType !== '8' }),
  secret('privateKey', 'Clave privada (SecretKey)', { maxLength: 128 }),
  text('innerDomain', 'Dominio de intranet', { maxLength: 128 }),
  text('outerDomain', 'Dominio de extranet', { maxLength: 128, validate: (v, all) => (all.enable && all.ossType !== '8' && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) }),
  num('ordinaryDays', 'Conservar archivos normales', { min: 10, max: 2400, unit: 'días', required: true, default: 180 }),
  num('alarmDays', 'Conservar archivos de alarma', { min: 10, max: 2400, unit: 'días', required: true, default: 180 }),
]

const roadKeys = ['platformCode', 'endpoint', 'regionId', 'accessId', 'accessKey', 'projectName', 'rolearn', 'devstatusTopicName', 'alarmTopicName', 'subId']

const triple = (raw: unknown) => {
  const [on = '0', a = '', b = ''] = str(raw).split(';')
  return { on, a, b }
}

const mailRows = (v: Values, s: Secrets) => {
  const rows = v.emailBoxes as PairRowLike[]
  const pw = (s.emailBoxes as string[]) ?? []
  return rows.map((r, i) => ({ address: r.a.trim(), password: pw[i] ?? '' }))
}

export const PARAMETROS: ScreenDef[] = [
  {
    kind: 'settings',
    id: 'generales',
    group: G,
    title: 'Parámetros generales',
    description: 'Contraseñas por defecto, caducidad, puertos y reglas de la plataforma.',
    keywords: ['contrasena', 'caducidad', 'puerto', 'tts', 'filtro', 'imagen', 'reproductor'],
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const t = triple(raw.passwordModifyConfig)
        return { ...raw, pwdEnabled: t.on, pwdExpiry: t.a, pwdReminder: t.b }
      },
    },
    sections: [
      {
        id: 'parametros',
        title: 'Parámetros generales',
        description: 'Se guardan juntos: el servidor reemplaza todo el bloque. La pantalla se recargará al guardar.',
        fields: [
          secret('vehiclePassword', 'Contraseña por defecto de empresas, usuarios y vehículos', { maxLength: 16, validate: (v) => (typeof v === 'string' && v !== '' && v.length < 4 ? 'Usa entre 4 y 16 caracteres.' : undefined) }),
          sw('pwdEnabled', 'Pedir cambio periódico de contraseña'),
          num('pwdExpiry', 'Caduca a los', { unit: 'días', min: 1, max: 9999, showIf: (v) => Boolean(v.pwdEnabled), required: true }),
          num('pwdReminder', 'Avisar con', { unit: 'días de anticipación', min: 1, max: 9999, showIf: (v) => Boolean(v.pwdEnabled), required: true, validate: (v, all) => (all.pwdEnabled && Number(v) >= Number(all.pwdExpiry) ? 'El aviso debe ser menor que los días de caducidad.' : undefined) }),
          text('httpsMapHttpPort', 'Mapeo de puertos HTTPS (ej. 6604:16604; 6605:16605)', { maxLength: 200, readKey: 'httpsMapHttpPort.dataValue' }),
          num('webSendingPort', 'Puerto de envío web', { min: 0, max: 65535 }),
          num('videoCloseTime', 'Cierre automático de la vista previa', { unit: 'segundos', min: 0, max: 9999999999, readKey: 'videoClose' }),
          num('vehicleOnline', 'Un vehículo se considera en línea tras', { unit: 'horas', min: 0, max: 99, readKey: 'vehicleOlTime' }),
          num('vehicleDriving', 'Y tras recorrer', { unit: 'km', min: 0, max: 9999999999, readKey: 'vehicleOlLicheng' }),
          text('accountWhitelist', 'Cuentas con permiso de TTS (identificadores separados por coma)', { maxLength: 2048 }),
          area('textContentLimit', 'Palabras filtradas en los textos enviados (separadas por «|»)', { maxLength: 2048 }),
          { key: 'playerBackgroundImg', label: 'Imagen de fondo del reproductor', type: 'image', image: IMAGE },
          sw('adminRecvPlatformType1', 'El administrador recibe la plataforma subordinada del tipo de inspección conectado (809)'),
          sw('LimitEnable', 'Autorización por usuario de funciones 808'),
          secret('authenticationCode', 'Código de autenticación del dispositivo facial de bus escolar', { maxLength: 200 }),
          text('systemIdentification', 'Identificación del sistema (809)', { maxLength: 200, readKey: 'identificationCode.systemIdentification' }),
          secret('signatureKeyIdentification', 'Clave de firma (809)', { maxLength: 200, readKey: 'identificationCode.signatureKeyIdentification' }),
        ],
        save: {
          action: `${S}saveParamsConfigEx`,
          // `instr` y `style` solo los define la interfaz policial; el resto de instalaciones envía instr=0.
          query: { instr: 0 },
          confirm: 'Estos parámetros afectan a toda la plataforma y la pantalla se recargará. ¿Guardar?',
          build: (v, s) => ({
            vehiclePassword: s.vehiclePassword,
            httpsMapHttpPort: str(v.httpsMapHttpPort),
            webSendingPort: str(v.webSendingPort),
            passwordModifyConfig: `${v.pwdEnabled ? '1' : '0'};${str(v.pwdExpiry)};${str(v.pwdReminder)}`,
            videoCloseTime: str(v.videoCloseTime),
            vehicleOnline: str(v.vehicleOnline),
            vehicleDriving: str(v.vehicleDriving),
            accountWhitelist: str(v.accountWhitelist),
            textContentLimit: str(v.textContentLimit),
            playerBackgroundImg: str(v.playerBackgroundImg),
            adminRecvPlatformType1: flag(v.adminRecvPlatformType1),
            LimitEnable: flag(v.LimitEnable),
            authenticationCode: s.authenticationCode,
            systemIdentification: str(v.systemIdentification),
            signatureKeyIdentification: s.signatureKeyIdentification,
          }),
        },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'comunicaciones',
    group: G,
    title: 'Correo, llamadas y WeChat',
    description: 'Cuentas para enviar informes y avisos.',
    keywords: ['smtp', 'email', 'correo', 'wechat', 'aliyun', 'llamada', 'buzon'],
    load: {
      action: `${S}reportConfig`,
      // Horas de envío de WeChat: las lee el CMS con un servicio aparte (SafeReportPushController).
      extra: async () => {
        const res = await restRead<{ responseMap?: Record<string, unknown> }>('808gps/SafeReportPushController_getSafeReportPushConfig.action')
        const m = obj(res.responseMap)
        return { dayReport: m.day, weekReport: m.week, monthReport: m.month }
      },
      pick: (raw): Values => {
        const w = obj(raw.wechatConfig)
        const sc = obj(raw.schoolWechatConfig)
        const b = triple(raw.blackReportConfig)
        const g = triple(raw.guangDongReportConfig)
        return {
          ...raw,
          emailPort: raw.emailPort || '465',
          enableBlack: b.on, dayBlack: b.a, monthBlack: b.b, enableGd: g.on, dayGd: g.a,
          wxProgramAppId: w.wxProgramAppId, wxProgramAppSecret: w.wxProgramAppSecret, appId: w.AppID, appSecret: w.AppSecret,
          templateId: w.TemplateID, templateIdByReport: w.TemplateIDByReport, templateIdByInspect: w.TemplateIDByInspect,
          schoolWxProgramAppId: sc.schoolWxProgramAppId, schoolWxProgramAppSecret: sc.schoolWxProgramAppSecret, schoolProgramAppId: sc.schoolProgramAppId,
          schoolProgramAppSecret: sc.schoolProgramAppSecret, schoolComingSoonTemplateID: sc.schoolComingSoonTemplateID, schoolReachTemplateID: sc.schoolReachTemplateID, schoolPayByCardTemplateID: sc.schoolPayByCardTemplateID,
        }
      },
    },
    sections: [
      {
        id: 'comunicaciones',
        title: 'Correo, llamadas y WeChat',
        description: 'Se guardan juntos: el servidor reemplaza todo el bloque.',
        fields: [
          text('emailHost', 'Servidor SMTP', { maxLength: 32 }),
          num('emailPort', 'Puerto SMTP', { min: 1, max: 999999 }),
          { key: 'emailBoxes', label: 'Buzones de envío', type: 'pairs', pairs: { addressKey: 'emailAddress', secretKey: 'emailPassword', addressLabel: 'Buzón', secretLabel: 'Código de autorización', validateAddress: (a) => (a.length > 32 ? `«${a}» supera los 32 caracteres.` : EMAIL_RE.test(a) ? undefined : `«${a}» no es un correo válido.`) } },
          hour('emailDayReport', 'Hora del informe diario por correo', { min: 0 }),
          hour('emailWeekReport', 'Hora del informe semanal por correo (lunes)', { min: 0 }),
          hour('emailMonthReport', 'Hora del informe mensual por correo (día 1)', { min: 0 }),
          secret('alyCallAccessKeyId', 'Llamadas Aliyun: AccessKey ID', { maxLength: 2048 }),
          secret('alyCallAccessKeySecret', 'Llamadas Aliyun: AccessKey Secret', { maxLength: 2048 }),
          text('alyCallTemplateId', 'Llamadas Aliyun: plantilla', { maxLength: 2048 }),
          text('wxProgramAppId', 'WeChat: AppID del mini programa', { maxLength: 60 }),
          secret('wxProgramAppSecret', 'WeChat: AppSecret del mini programa', { maxLength: 60 }),
          text('appId', 'WeChat: AppID de la cuenta', { maxLength: 60 }),
          secret('appSecret', 'WeChat: AppSecret de la cuenta', { maxLength: 60 }),
          text('templateId', 'WeChat: plantilla de alarmas', { maxLength: 60 }),
          text('templateIdByReport', 'WeChat: plantilla de informes', { maxLength: 60 }),
          text('templateIdByInspect', 'WeChat: plantilla de inspecciones', { maxLength: 60 }),
          text('schoolWxProgramAppId', 'Bus escolar: AppID del mini programa', { maxLength: 60 }),
          secret('schoolWxProgramAppSecret', 'Bus escolar: AppSecret del mini programa', { maxLength: 60 }),
          text('schoolProgramAppId', 'Bus escolar: AppID del programa', { maxLength: 60 }),
          secret('schoolProgramAppSecret', 'Bus escolar: AppSecret del programa', { maxLength: 60 }),
          text('schoolComingSoonTemplateID', 'Bus escolar: plantilla «llega pronto»', { maxLength: 60 }),
          text('schoolReachTemplateID', 'Bus escolar: plantilla «llegó»', { maxLength: 60 }),
          text('schoolPayByCardTemplateID', 'Bus escolar: plantilla de pago con tarjeta', { maxLength: 60 }),
          hour('dayReport', 'WeChat: hora del informe diario'),
          hour('weekReport', 'WeChat: hora del informe semanal (lunes)'),
          hour('monthReport', 'WeChat: hora del informe mensual (día 1)'),
          sw('enableBlack', 'Informe de empresas de control conjunto (etiqueta negra)'),
          hour('dayBlack', 'Etiqueta negra: hora del informe diario', { showIf: (v) => Boolean(v.enableBlack) }),
          hour('monthBlack', 'Etiqueta negra: hora del informe mensual', { showIf: (v) => Boolean(v.enableBlack) }),
          sw('enableGd', 'Libro de monitoreo de Guangdong'),
          hour('dayGd', 'Guangdong: hora del informe diario', { showIf: (v) => Boolean(v.enableGd) }),
        ],
        save: {
          action: `${S}saveWebChatConfig`,
          build: (v, s) => ({
            blackReportConfig: `${flag(v.enableBlack)};${str(v.dayBlack)};${str(v.monthBlack)}`,
            guangDongReportConfig: `${flag(v.enableGd)};${str(v.dayGd)};`,
            alyCallAccessKeyId: s.alyCallAccessKeyId,
            alyCallAccessKeySecret: s.alyCallAccessKeySecret,
            alyCallTemplateId: str(v.alyCallTemplateId),
            wxProgramAppId: str(v.wxProgramAppId), appId: str(v.appId), wxProgramAppSecret: s.wxProgramAppSecret, appSecret: s.appSecret,
            dayReport: str(v.dayReport), weekReport: str(v.weekReport), monthReport: str(v.monthReport),
            templateId: str(v.templateId), templateIdByReport: str(v.templateIdByReport), templateIdByInspect: str(v.templateIdByInspect),
            emailSubscriptionsPushData: {
              emailHost: str(v.emailHost),
              emailPort: str(v.emailPort),
              emailAddress: mailRows(v, s).map((r) => r.address).join(';'),
              emailPassword: mailRows(v, s).map((r) => r.password).join(';'),
              emailDayReport: str(v.emailDayReport),
              emailWeekReport: str(v.emailWeekReport),
              emailMonthReport: str(v.emailMonthReport),
            },
            schoolWxProgramAppId: str(v.schoolWxProgramAppId), schoolWxProgramAppSecret: s.schoolWxProgramAppSecret, schoolProgramAppId: str(v.schoolProgramAppId),
            schoolProgramAppSecret: s.schoolProgramAppSecret, schoolComingSoonTemplateID: str(v.schoolComingSoonTemplateID), schoolReachTemplateID: str(v.schoolReachTemplateID), schoolPayByCardTemplateID: str(v.schoolPayByCardTemplateID),
          }),
        },
        actions: [
          {
            id: 'probar-correo',
            label: 'Enviar correo de prueba',
            inputLabel: 'Correo que recibirá la prueba',
            confirm: 'Se enviará un correo real de prueba desde cada buzón guardado hacia la dirección que indiques.',
            success: 'El correo de prueba se envió. Revisa la bandeja de entrada.',
            run: async (mailbox, v, s) => {
              const rows = mailRows(v, s)
              if (rows.length === 0) return { ok: false, message: 'Agrega y guarda al menos un buzón de envío.' }
              if (!EMAIL_RE.test(mailbox)) return { ok: false, message: 'El correo de destino no es válido.' }
              const body = rows.map((r) => ({ emailAddress: r.address, emailPassword: r.password, mailbox, emailHost: str(v.emailHost), emailPort: str(v.emailPort) }))
              const res = await restWrite<{ result?: number; message?: string }>('test-mailboxAndSMS/mailbox', body)
              return { ok: Number(res.result ?? 0) === 0, message: res.message }
            },
          },
        ],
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
    load: { action: `${S}reportConfig`, pick: ossPick },
    sections: [
      {
        id: 'oss',
        title: 'Proveedor y retención',
        fields: ossFields,
        save: {
          action: `${S}saveStorageConfig`,
          confirm: 'Cambiar el almacenamiento afecta a dónde se guardan y se buscan las evidencias nuevas. ¿Guardar?',
          build: (v, s) => ({
            alyossconf: [
              v.enable ? v.ossType : '0',
              str(v.bucket),
              v.ossType === '8' ? '' : s.accessKey,
              s.privateKey,
              ...(v.ossType === '5' ? ['', str(v.outerDomain).trim()] : [str(v.outerDomain).trim(), str(v.outerDomain).trim()]),
              str(v.ordinaryDays),
              str(v.alarmDays),
            ].join('|'),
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
        description: 'En Baidu OCR las tres claves deben tener la misma cantidad de elementos separados por coma; el servidor no valida esto, revísalo antes de guardar.',
        fields: [
          sw('weatherPaid', 'Edición comercial del servicio de clima'),
          secret('weatherKey', 'Clave del servicio de clima', { maxLength: 2048 }),
          secret('baiduorcAppId', 'Baidu OCR: AppID', { maxLength: 2048 }),
          secret('baiduorcClientId', 'Baidu OCR: ClientID', { maxLength: 2048 }),
          secret('baiduorcClientSecret', 'Baidu OCR: ClientSecret', { maxLength: 2048 }),
          secret('cqjdApikey', 'Proveedor de SIM A: clave de API', { maxLength: 200, readKey: 'simCardMerchantConfig.CQJD_APIKEY' }),
          secret('cqjdPwd', 'Proveedor de SIM A: contraseña', { maxLength: 200, readKey: 'simCardMerchantConfig.CQJD_PWD' }),
          secret('szzyToken', 'Proveedor de SIM B: token', { maxLength: 200, readKey: 'simCardMerchantConfig.SZZY_TOKEN' }),
        ],
        save: {
          action: `${S}saveThirdPartyKeyConfig`,
          build: (v, s) => ({
            weatherKey: s.weatherKey,
            weatherPaid: flag(v.weatherPaid),
            baiduorcAppId: s.baiduorcAppId,
            baiduorcClientId: s.baiduorcClientId,
            baiduorcClientSecret: s.baiduorcClientSecret,
            cqjdApikey: s.cqjdApikey,
            cqjdPwd: s.cqjdPwd,
            szzyToken: s.szzyToken,
          }),
        },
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
    load: {
      action: `${S}reportConfig`,
      pick: (raw): Values => {
        const [white = '', evening = ''] = dv(raw.whiteEvening).split(';')
        return { peak: dv(raw.peak), white, evening }
      },
    },
    sections: [
      {
        id: 'turnos',
        title: 'Horarios',
        fields: [
          list('peak', 'Horas pico de operación (HH:mm - HH:mm)', { sep: ';' }),
          text('white', 'Turno de día (HH:mm - HH:mm)', { pattern: /^\d{2}:\d{2} ?- ?\d{2}:\d{2}$/, patternMessage: 'Usa el formato HH:mm - HH:mm.' }),
          text('evening', 'Turno de tarde (HH:mm - HH:mm)', { pattern: /^\d{2}:\d{2} ?- ?\d{2}:\d{2}$/, patternMessage: 'Usa el formato HH:mm - HH:mm.' }),
        ],
        save: { action: `${S}saveParameter905Config`, build: (v) => ({ peak: (v.peak as string[]).join(';'), whiteEvening: `${str(v.white)};${str(v.evening)}` }) },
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
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ enable: raw.whiteEnable, ipList: raw.whiteList }) },
    sections: [
      {
        id: 'lista-blanca',
        title: 'Control de acceso por IP',
        fields: [sw('enable', 'Activar la lista blanca'), area('ipList', 'Direcciones permitidas (una por línea)', { maxLength: 4000 })],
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
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ ...raw, smsProvider: raw.smsProvider || '0' }) },
    sections: [
      {
        id: 'sms',
        title: 'Proveedor de SMS',
        description: 'Se guardan los datos de ambos proveedores juntos.',
        fields: [
          sel('smsProvider', 'Proveedor', opts(['0', 'Alibaba Cloud SMS'], ['1', 'Amazon SMS']), { required: true, default: '0' }),
          secret('alySmsAccessKeyID', 'Alibaba: AccessKey ID', { maxLength: 200, showIf: (v) => v.smsProvider === '0' }),
          secret('alySmsAccessKeySecret', 'Alibaba: AccessKey Secret', { maxLength: 200, showIf: (v) => v.smsProvider === '0' }),
          text('alySmsRegionId', 'Alibaba: región', { default: 'cn-hangzhou', showIf: (v) => v.smsProvider === '0' }),
          text('alySmsSignName', 'Alibaba: firma', { showIf: (v) => v.smsProvider === '0' }),
          text('alySmsAlarm661TemplateID', 'Alibaba: plantilla de alarma 661', { showIf: (v) => v.smsProvider === '0' }),
          sw('alySmsNotLimit20', 'Alibaba: quitar el límite de 20 caracteres por parámetro', { showIf: (v) => v.smsProvider === '0' }),
          secret('awsSmsAccessKeyID', 'Amazon: AccessKey ID', { maxLength: 200, showIf: (v) => v.smsProvider === '1' }),
          secret('awsSmsAccessKeySecret', 'Amazon: AccessKey Secret', { maxLength: 200, showIf: (v) => v.smsProvider === '1' }),
          text('awsSmsRegion', 'Amazon: región', { default: 'us-east-2', showIf: (v) => v.smsProvider === '1' }),
        ],
        save: {
          action: `${S}mergeSMSConfig`,
          build: (v, s) => ({
            SMSType: str(v.smsProvider),
            AlySmsAccessKeyID: s.alySmsAccessKeyID,
            AlySmsAccessKeySecret: s.alySmsAccessKeySecret,
            AlySmsRegionId: str(v.alySmsRegionId),
            AlySmsSignName: str(v.alySmsSignName),
            AlySmsTemplateID: str(v.alySmsAlarm661TemplateID),
            AlySmsNotLimit20: v.alySmsNotLimit20 ? 1 : '0',
            AwsSmsAccessKeyID: s.awsSmsAccessKeyID,
            AwsSmsAccessKeySecret: s.awsSmsAccessKeySecret,
            AwsSmsRegion: str(v.awsSmsRegion),
          }),
        },
        actions: [
          {
            id: 'probar-sms',
            label: 'Enviar SMS de prueba',
            inputLabel: 'Número de celular que recibirá la prueba',
            confirm: 'Se enviará un SMS real de prueba con el proveedor guardado. Puede generar costo.',
            success: 'El SMS de prueba se envió.',
            run: async (phone) => {
              const res = await restRead<{ result?: number; message?: string }>('test-mailboxAndSMS/sms', { phone })
              return { ok: Number(res.result ?? 0) === 0, message: res.message }
            },
          },
        ],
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
        const p = str(obj(raw.roadLevelConfig).roadLevelConfig).split('|')
        return Object.fromEntries(roadKeys.map((k, i) => [k, p[i]]))
      },
    },
    sections: [
      {
        id: 'iot',
        title: 'Conexión',
        fields: [
          text('platformCode', 'Código de plataforma', { maxLength: 100 }),
          ...(['endpoint', 'regionId', 'accessId'] as const).map((k) => text(k, { endpoint: 'Endpoint', regionId: 'Región', accessId: 'AccessID' }[k], { maxLength: 100, default: k === 'regionId' ? 'cn-hangzhou' : undefined, validate: (v, all) => (str(all.platformCode).trim() && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) })),
          secret('accessKey', 'AccessKey', { maxLength: 100 }),
          ...(['projectName', 'rolearn', 'devstatusTopicName', 'alarmTopicName', 'subId'] as const).map((k) => text(k, { projectName: 'Proyecto', rolearn: 'Rol (ARN)', devstatusTopicName: 'Tema de estado de equipos', alarmTopicName: 'Tema de alarmas', subId: 'Suscripción' }[k], { maxLength: 100, validate: (v, all) => (str(all.platformCode).trim() && !str(v).trim() ? 'Este dato es obligatorio.' : undefined) })),
        ],
        save: { action: `${S}saveRoadLevelConfig`, build: (v, s) => ({ roadLevelConfig: roadKeys.map((k) => (k === 'accessKey' ? str(s.accessKey) : str(v[k]))).join('|') }) },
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
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ enable: raw.bindDomainNameIpEnable, list: raw.bindDomainNameIpList }) },
    sections: [
      {
        id: 'dominio-ip',
        title: 'Asociaciones',
        fields: [sw('enable', 'Activar'), area('list', 'Dominios e IP (uno por línea)', { maxLength: 4000 })],
        save: { action: `${S}saveBindDomainNameIpConfig` },
      },
    ],
  },
]
