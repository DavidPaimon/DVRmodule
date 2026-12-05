import type { FieldDef, ListScreenDef, ScreenDef, SettingsScreen } from '../engine/types'
import { ALARM_CATALOG } from './alarmCatalog'
import { ALARMS_DAILY_EX, ALARMS_MODE_10, ALARMS_WISDOM, SAFETY_PROTOCOLS } from './alarmModes.generated'
import { opts, sel, text } from './dsl'

const S = 'StandardServerAction_'

const toOptions = (rows: ReadonlyArray<readonly [string, string, string]>, exclude: ReadonlySet<string> = new Set()) =>
  rows.filter(([id]) => !exclude.has(id)).map(([value, label, group]) => ({ value, label, group }))

export const ALARM_OPTIONS = toOptions(ALARM_CATALOG)
const TPMS_IDS = new Set(ALARM_CATALOG.filter(([, , g]) => g === 'Presión de neumáticos').map(([id]) => id))
const SETS = {
  dailyEx: toOptions(ALARMS_DAILY_EX, new Set(['542', '543'])),
  mode10: toOptions(ALARMS_MODE_10),
  comprehensive: toOptions(ALARMS_MODE_10, new Set(['632', ...TPMS_IDS])),
  wisdom: toOptions(ALARMS_WISDOM),
}

export const RULE_CATALOG: ReadonlyArray<readonly [id: string, name: string, group: string]> = [
  ['1', 'Regla de fatiga', 'Fatiga'], ['41', 'Aviso de infracción por fatiga', 'Fatiga'], ['42', 'Vehículo en marcha: tiempo límite diario', 'Fatiga'],
  ['4', 'Velocidad por área y periodo', 'Límite de velocidad'], ['11', 'Velocidad por tramo', 'Límite de velocidad'], ['14', 'Aceleración por vía', 'Límite de velocidad'], ['5', 'Conducción nocturna', 'Límite de velocidad'],
  ['58', 'Niveles de sobrevelocidad', 'Límite de velocidad'], ['39', 'Exceso de velocidad', 'Límite de velocidad'], ['40', 'Exceso de velocidad nocturno', 'Límite de velocidad'], ['15', 'Posicionamiento anormal', 'Límite de velocidad'],
  ['55', 'Exceso de kilometraje', 'Límite de velocidad'], ['56', 'Botón de emergencia', 'Límite de velocidad'], ['45', 'Prohibido circular (Chuan)', 'Límite de velocidad'], ['48', 'Prohibido circular (Hei)', 'Límite de velocidad'],
  ['31', 'Rebasamiento', 'Sensores'], ['19', 'ACC', 'Sensores'], ['25', 'Pantalla negra de cámara', 'Sensores'], ['6', 'Tiempo de estacionamiento', 'Sensores'], ['20', 'Reporte de ubicación', 'Sensores'], ['21', 'Desconexión prolongada', 'Sensores'],
  ['17', 'Reconocimiento del conductor', 'Identidad'], ['22', 'Verificación dinámica', 'Identidad'],
  ['2', 'Prohibido entrar a un área', 'Región y ruta'], ['3', 'Prohibido salir de un área', 'Región y ruta'], ['7', 'Desvío de línea', 'Región y ruta'], ['12', 'Puntos clave', 'Región y ruta'], ['27', 'Línea de valla', 'Región y ruta'],
  ['28', 'Alarma agregada', 'Región y ruta'], ['29', 'Punto caliente', 'Región y ruta'], ['52', 'Colisión', 'Región y ruta'], ['49', 'Zonas no clave', 'Región y ruta'],
  ['13', 'Vinculación de alarmas', 'Alarmas'], ['16', 'Alarma de nivel 2', 'Alarmas'], ['24', 'Recordatorio de manejo', 'Alarmas'], ['32', 'Protección de alarmas', 'Alarmas'], ['33', 'Falsos positivos', 'Alarmas'],
  ['35', 'Alarmas de cinco niveles', 'Alarmas'], ['43', 'Riesgo de tres niveles', 'Alarmas'], ['44', 'Manejo clasificado', 'Alarmas'], ['53', 'Alarma frecuente', 'Alarmas'],
  ['9', 'Grabación programada', 'Tareas'], ['8', 'Foto programada', 'Tareas'], ['10', 'Descarga por Wi-Fi', 'Tareas'], ['30', 'Texto a voz programado', 'Tareas'],
  ['18', 'Carretera temporal', 'Otras'], ['23', 'Accesorio', 'Otras'], ['38', 'Embargo por vencer', 'Otras'], ['51', 'Recordatorio de vencimiento', 'Otras'], ['54', 'Parada y prohibición de operar', 'Otras'], ['57', 'Estadística de pasajeros', 'Otras'],
]

const alarmField = (options: FieldDef['options'], readKey: string, saveKey: string, label: string, required = false): FieldDef => ({
  key: 'alarms',
  label,
  type: 'multi',
  options,
  readKey,
  saveKey,
  required,
  help: 'Cada alarma aparece por categoría. Si el servidor tiene guardado algún identificador que esta lista no conoce, se conserva al guardar.',
  validate: required ? (v) => (String(v ?? '').trim() === '' ? 'Deja al menos una alarma seleccionada.' : undefined) : undefined,
})

function alarmScreen(
  id: string,
  title: string,
  description: string,
  getAction: string,
  readKey: string,
  saveAction: string,
  saveKey: string,
  opt: { required?: boolean; extra?: Record<string, string | number>; keywords?: string[]; set: keyof typeof SETS },
): SettingsScreen {
  return {
    kind: 'settings',
    id,
    group: 'alarmas',
    title,
    description,
    keywords: ['alarma', ...(opt.keywords ?? [])],
    load: { action: `${S}${getAction}`, root: 'info' },
    sections: [
      {
        id,
        title: 'Alarmas incluidas',
        fields: [alarmField(SETS[opt.set], readKey, saveKey, 'Tipos de alarma', opt.required)],
        save: { action: `${S}${saveAction}`, build: (v) => ({ [saveKey]: String(v.alarms ?? ''), ...opt.extra }) },
      },
    ],
  }
}

const LANGS = opts(['1', 'Chino'], ['2', 'Chino tradicional'], ['3', 'Inglés'])

const nombreAlarma: ListScreenDef = {
  kind: 'list',
  id: 'nombre-alarma',
  group: 'seguridad-activa',
  title: 'Nombres personalizados de alarmas',
  description: 'Cambia el nombre que se muestra de ciertas alarmas de seguridad activa por idioma.',
  keywords: ['nombre', 'alarma', 'idioma'],
  list: {
    action: `${S}loadAlarmNameConfigList`,
    params: { page: 1, rp: 200 },
    idKey: 'id',
    nameKey: 'newName',
    noun: 'nombre de alarma',
    filter: { key: 'name', label: 'Buscar por nombre actual' },
    columns: [
      { key: 'newName', header: 'Nombre actual' },
      { key: 'langType', header: 'Idioma', render: (r) => LANGS.find((l) => l.value === String(r.langType))?.label ?? String(r.langType ?? '') },
      { key: 'oldAlarmName', header: 'Nombre inicial' },
    ],
    form: [
      sel('alarmType', 'Alarma a renombrar', opts(['620', 'Llamada telefónica de alarma'], ['626', 'Conductor anormal'], ['708', 'Conductor no detectado'], ['710', 'Ambas manos fuera del volante'], ['706', 'Sin cinturón de seguridad'], ['734', 'Sonda bloqueada'], ['740', 'Sobrecarga del vehículo']), { required: true }),
      sel('langType', 'Idioma', LANGS, { required: true }),
      text('newName', 'Nombre nuevo', { required: true, maxLength: 40 }),
    ],
    saveAction: `${S}saveAlarmNameConfig`,
    deleteAction: `${S}deleteAlarmName`,
    addLabel: 'Agregar nombre',
  },
}

export const ALARMAS: ScreenDef[] = [
  alarmScreen('alarmas-clave-ex', 'Alarmas clave: informes y atención', 'Alarmas que alimentan los informes de seguridad, controladores en red y trámite de alarmas.', 'getKeyAlarmConfigEx', 'dataValue', 'saveKeyAlarmConfigEx', 'summaryAlarm', { set: 'dailyEx' }),
  alarmScreen('alarmas-clave-integral', 'Alarmas clave integrales', 'Alarmas del flujo de atención de seguridad activa.', 'getComprehenKeyAlarmConfig', 'dataValue', 'saveComprehenKeyAlarmConfig', 'alarms', { required: true, set: 'comprehensive' }),
  alarmScreen('alarmas-clave-seguridad', 'Alarmas clave del informe de seguridad', 'Equivale a «Alarmas clave: informes y atención» con otro servicio del CMS; configúrala igual.', 'getKeyAlarmConfig', 'dataValue', 'saveKeyAlarmConfig', 'summaryAlarm', { set: 'dailyEx' }),
  alarmScreen('alarmas-pantalla', 'Alarmas de la pantalla grande', 'Alarmas que muestra la pantalla de seguridad (WisdomScreen).', 'getWisdomScreenAlarmConfig', 'dataValue', 'saveWisdomScreenAlarmConfig', 'summaryAlarm', { keywords: ['pantalla'], set: 'wisdom' }),
  alarmScreen('envio-alarmas', 'Envío de alarmas', 'Qué alarmas se envían por push, SMS o correo a las cuentas.', 'loadAlarmPushConfig', 'armString', 'alarmPushConfig', 'armString', { extra: { accountID: 0 }, keywords: ['push', 'sms', 'correo', 'envio'], set: 'mode10' }),
  alarmScreen('estadisticas-alarmas', 'Estadísticas de alarmas personalizadas', 'Alarmas que se cuentan en las estadísticas.', 'getAlarmCustSummary', 'sAlarm', 'saveAlarmSummaryConfig', 'summaryAlarm', { keywords: ['estadisticas'], set: 'mode10' }),
  alarmScreen('alarmas-905', 'Tipos de alarma de infracción 905', 'Solo plataformas 905 de China.', 'get905AlarmCustSummary', 'sAlarm', 'save905AlarmConfig', 'summaryAlarm', { keywords: ['905'], set: 'mode10' }),
  {
    kind: 'settings',
    id: 'tipos-seguridad-activa',
    group: 'seguridad-activa',
    title: 'Tipos de alarma de seguridad activa',
    description: 'Qué tipos de alarma ADAS, DSM y otras aparecen en toda la plataforma.',
    keywords: ['adas', 'dsm', 'tipos', 'protocolo'],
    load: { action: `${S}reportConfig` },
    sections: [
      {
        id: 'tipos',
        title: 'Tipos activos',
        description: 'La selección auxiliar por protocolo solo marca casillas; después puedes desmarcar alarmas sueltas.',
        fields: [{ ...alarmField(ALARM_OPTIONS, 'otherSetting.protocol', 'protocol', 'Tipos de alarma', true), key: 'protocol', presets: SAFETY_PROTOCOLS.map((p) => ({ label: p.name, ids: p.ids })) }],
        save: {
          action: `${S}saveReportConfigEx`,
          confirm: 'La selección reemplaza a la actual en toda la plataforma y la pantalla se recargará. ¿Guardar?',
        },
      },
    ],
  },
  nombreAlarma,
  {
    kind: 'settings',
    id: 'reglas-personalizadas',
    group: 'reglas-personalizadas',
    title: 'Tipos de regla disponibles',
    description: 'Qué tipos de regla existen en el sistema. Los usuarios no administradores solo ven las habilitadas.',
    keywords: ['reglas', 'fatiga', 'velocidad', 'geocerca', 'vinculacion'],
    load: { action: `${S}getRuleCustomizeConfig`, root: 'info' },
    sections: [
      {
        id: 'reglas',
        title: 'Reglas habilitadas',
        description: 'La vinculación de alarmas (acciones) se habilita aquí y se configura en cada regla.',
        fields: [
          {
            key: 'rules',
            label: 'Tipos de regla',
            type: 'multi',
            options: RULE_CATALOG.map(([value, label, group]) => ({ value, label, group })),
            readKey: 'dataValue',
            saveKey: 'summaryAlarm',
            required: true,
            validate: (v) => (String(v ?? '').trim() === '' ? 'Deja al menos una regla seleccionada.' : undefined),
          },
        ],
        save: { action: `${S}saveRuleCustomizeConfig` },
      },
    ],
  },
]
