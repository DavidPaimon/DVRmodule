import type { ScreenDef, Values } from '../engine/types'
import { FLAG_LABELS } from './flagLabels'
import { area, flags, num, secret, sw, text } from './dsl'

const S = 'StandardServerAction_'
const L = (k: string) => FLAG_LABELS[k] ?? []
const str = (v: unknown) => String(v ?? '')
const dv = (x: unknown): string => (x && typeof x === 'object' ? str((x as Record<string, unknown>).dataValue) : str(x))

const SAVE_CUSTOM = `${S}saveCustomizeFunctionConfig`

const agreement = (id: string, title: string, readKey: string, flagKey: string, contentKey: string, action: string): ScreenDef => ({
  kind: 'settings',
  id,
  group: 'seguridad',
  title,
  description: 'Texto que verán los usuarios. El CMS lo guarda como HTML; aquí se edita el código tal cual y nunca se interpreta en pantalla.',
  keywords: ['acuerdo', 'legal', 'texto'],
  load: {
    action: `${S}reportConfig`,
    pick: (raw): Values => {
      const v = dv(raw[readKey])
      return { enabled: v.split(';')[0] === '1' ? '1' : '0', content: str(raw[contentKey]) }
    },
  },
  sections: [
    {
      id: id,
      title,
      fields: [sw('enabled', 'Mostrar este acuerdo'), area('content', 'Contenido', { maxLength: 20000 })],
      save: { action, build: (v) => ({ [flagKey]: v.enabled ? '1;' : '0;', [contentKey]: encodeURI(str(v.content)) }) },
    },
  ],
})

export const FUNCIONES: ScreenDef[] = [
  {
    kind: 'settings',
    id: 'menus-visibles',
    group: 'funciones',
    title: 'Menús y funciones visibles',
    description: 'Activa o esconde menús, paneles y pantallas de la plataforma. Cada lista respeta el orden del servidor.',
    keywords: ['menus', 'ocultar', 'paneles', 'pantallas'],
    sections: [
      {
        id: 'menus',
        title: 'Menús visibles',
        fields: [
          flags('configFunctionDataReport', 'Módulos', L('configFunctionDataReport')),
          flags('cloudDisplayManagement', 'Pantallas grandes', L('cloudDisplayManagement')),
          flags('kanbanManagement', 'Paneles', L('kanbanManagement')),
          flags('safeManagement', 'Seguridad activa', L('safeManagement'), { readKey: 'safeManagementNew' }),
          flags('historyBack', 'Recorridos', L('historyBack')),
          flags('operaManagement', 'Gestión', L('operaManagement'), { readKey: 'operaManagementNew' }),
        ],
        save: { action: SAVE_CUSTOM, confirm: 'Los menús cambian para todos los usuarios y la pantalla se recargará. ¿Guardar?' },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'funciones-generales',
    group: 'funciones',
    title: 'Funciones generales',
    description: 'Opciones de comportamiento: captcha, ocultar datos personales, marca de agua y más.',
    keywords: ['captcha', 'marca de agua', 'desensibilizar', 'sms', 'app'],
    sections: [
      {
        id: 'generales',
        title: 'Funciones generales',
        description: 'Cada opción es una posición fija de la cadena que guarda el servidor (50 en la variante estándar).',
        fields: [flags('commonManagement', 'Opciones', L('commonManagementStd'), { readKey: 'commonManagementNew' })],
        save: { action: SAVE_CUSTOM, build: (v) => ({ commonManagement: str(v.commonManagement) }), confirm: 'Estas opciones cambian el comportamiento de toda la plataforma. ¿Guardar?' },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'informes-habilitados',
    group: 'informes',
    title: 'Informes habilitados',
    description: 'Elige qué informes aparecen en el módulo de Reportes.',
    keywords: ['informes', 'reportes', 'ocultar'],
    sections: [
      {
        id: 'informes',
        title: 'Informes por categoría',
        fields: [
          flags('vehicleDataReport', 'Vehículos', L('vehicleDataReport')),
          flags('otherDataReport', 'Otros datos', L('otherDataReport')),
          flags('ledgerReport', 'Libros de monitoreo', L('ledgerReport')),
          flags('vehicleSupervisionReport', 'Supervisión de vehículos', L('vehicleSupervisionReport')),
          flags('electricFenceReport', 'Geocercas', L('electricFenceReport')),
          flags('sensorDataReport', 'Sensores', L('sensorDataReport')),
          flags('regulatoryAssessmentReport', 'Evaluación regulatoria', L('regulatoryAssessmentReport')),
          flags('operationFaultReport', 'Operación y fallas', L('operationFaultReport')),
        ],
        save: { action: `${S}saveFunctionConfig`, query: { type: 'reportFunctionConfigure' }, build: (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, str(x)])) },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'estadisticas-ruta',
    group: 'informes',
    title: 'Estadísticas diarias por ruta',
    description: 'Estadísticas de carretera por ruta (principalmente China).',
    keywords: ['ruta', 'diario', 'linea'],
    load: { action: `${S}reportConfig`, pick: (raw): Values => ({ enable: raw.dailyReportRouteIsEnable, width: raw.dailyReportRouteLineWidth }) },
    sections: [
      {
        id: 'ruta',
        title: 'Ruta',
        description: 'Los usuarios autorizados y la línea o área se administran en el módulo de reglas; aquí solo se activa y se define el ancho.',
        fields: [sw('enable', 'Activar estadísticas por ruta'), num('width', 'Ancho de línea', { unit: 'm', min: 1, max: 100000, required: true, default: 100 })],
        save: { action: `${S}mergeDailyReportStatistics`, build: (v) => ({ routeStatisticalConfig: { isEnable: v.enable ? '1' : '0', lineWidth: str(v.width) } }) },
      },
    ],
  },
  {
    kind: 'settings',
    id: 'seguridad-sistema',
    group: 'seguridad',
    title: 'Seguridad del sistema',
    description: 'Políticas de contraseñas, acceso a la API, CORS y filtros. Afecta a todo el servidor.',
    keywords: ['cors', 'csp', 'api', 'xss', 'contrasena', 'bloqueo'],
    sections: [
      {
        id: 'seguridad',
        title: 'Seguridad del sistema',
        description: 'Activar «Prohibir el acceso a la API» o «solo POST» puede romper integraciones existentes.',
        fields: [
          flags('safeConfigDataReport', 'Políticas activas', L('safeConfigDataReport')),
          text('crosUrl', 'Orígenes permitidos para CORS (Access-Control-Allow-Origin)', { readKey: 'otherSetting.crosUrl', maxLength: 1000 }),
          text('fileType', 'Tipos de archivo permitidos al subir', { readKey: 'otherSetting.fileType', maxLength: 1000 }),
          text('xssFilter', 'Filtro XSS (lista o patrón)', { readKey: 'otherSetting.xssFilter', maxLength: 10000 }),
          secret('authenticationCode', 'Código de autenticación', { maxLength: 200 }),
        ],
        save: { action: SAVE_CUSTOM, confirm: 'Estos cambios aplican a todo el servidor y pueden dejar sin acceso a clientes de la API. ¿Guardar?' },
      },
    ],
  },
  agreement('acuerdo-privacidad', 'Acuerdo de privacidad', 'privacyAgreementConfig', 'privacyAgreementReport', 'wangeContent', `${S}savePrivacyAgreement`),
  agreement('acuerdo-usuario', 'Acuerdo de usuario', 'userAgreementConfig', 'userAgreementReport', 'userWangeContent', `${S}saveUserAgreement`),
]
