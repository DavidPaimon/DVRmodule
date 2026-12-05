import { alarmIds, choice, date, IDLING, levelFields, num, opts, PRIORITY, rows, SPEED, sw, time, txt, YES_NO, zone } from './form/builders'
import { normalize } from '../../shared/lib/normalize'
import { notAllZero, orderCheck, type Check, type Field, type Values } from './form/schema'

export type GroupId = 'fatiga' | 'velocidad' | 'sensores' | 'identidad' | 'zonas' | 'alarmas' | 'programadas' | 'otras'

export const GROUPS: Array<{ id: GroupId; label: string }> = [
  { id: 'fatiga', label: 'Fatiga y tiempo de conducción' },
  { id: 'velocidad', label: 'Límites de velocidad' },
  { id: 'sensores', label: 'Sensores y dispositivo' },
  { id: 'identidad', label: 'Identidad del conductor' },
  { id: 'zonas', label: 'Zonas y rutas' },
  { id: 'alarmas', label: 'Alarmas' },
  { id: 'programadas', label: 'Tareas programadas' },
  { id: 'otras', label: 'Otras' },
]

export interface RuleType {
  /** Entero que usa el CMS en `type`. */
  id: number
  /** Nombre corto que usa el CMS en `ruleType` al listar. */
  key: string
  name: string
  group: GroupId
  priority: 'alta' | 'media' | 'baja'
  /** Específica del mercado chino: se muestra solo si el servidor la habilita. */
  china?: boolean
  /** Sin bloque de horario/fotos/video/avisos. */
  light?: boolean
  /** La regla trae sus propias voces (no se añade el campo de voz común). */
  ownVoice?: boolean
  /** El CMS no permite asignarla a mano (juzga a toda la organización). */
  noAssign?: boolean
  /** Desactivada en el CMS legacy; no se ofrece para crear. */
  disabled?: boolean
  description?: string
  fields: Field[]
  checks?: Check[]
}

type Def = Omit<RuleType, 'fields'> & { fields?: Field[] }
const T = (d: Def): RuleType => ({ fields: [], ...d })

const SIZE = opts(['1', 'Mayor que'], ['2', 'Mayor o igual que'], ['3', 'Igual a'], ['4', 'Menor que'], ['5', 'Menor o igual que'])
const ROAD_SERVICE = opts(['0', 'Por defecto'], ['1', 'Barra de mapa'], ['2', 'Careland'], ['3', 'Autonavi'], ['4', '4D'], ['5', 'Baidu'], ['6', 'Alibaba'])
const MAX_IF_FIXED = (v: Values) => v.limitType === '0'
const lastTime = () => num('lastTime', 'Tolerancia', { min: 0, max: 600, def: 0, unit: 's' })
const warning = (): Field[] => [
  sw('warningAlarm', 'Avisar antes de superar el límite'),
  num('earlyWarnPercent', 'Porcentaje de aviso previo', { min: 1, max: 100, def: 1, unit: '%', showIf: (v) => v.warningAlarm === true }),
]
const speedPair = (): Field[] => [
  num('maxSpeed', 'Velocidad máxima', { ...SPEED, req: true }),
  num('minSpeed', 'Velocidad mínima', { ...SPEED, req: true, def: 0 }),
]
const speedChecks: Check[] = [orderCheck('minSpeed', 'maxSpeed', 'La mínima no puede superar a la máxima.'), notAllZero(['maxSpeed', 'minSpeed'], 'Indica al menos un límite de velocidad.')]
const bandRadius = (label = 'Ancho de la franja') => num('offsetWidth', label, { req: true, min: 20, max: 999, def: 50, unit: 'm' })
const levelsTimeDist = (prefix: string): Field[] => [
  sw(`${prefix}Levels`, 'Alarma por niveles'),
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    num(`${prefix}Time${n}`, `Nivel ${n}: tiempo`, { req: true, min: 1, max: 999999, unit: 's', showIf: (v) => v[`${prefix}Levels`] === true }),
    num(`${prefix}Dist${n}`, `Nivel ${n}: distancia`, { req: true, min: 1, max: 999999, unit: 'm', showIf: (v) => v[`${prefix}Levels`] === true }),
  ]),
]
const period = (n: number): Field[] => [
  time(`p${n}Begin`, `Franja ${n}: inicio`, '00:00:00', { req: n === 1 }),
  time(`p${n}End`, `Franja ${n}: fin`, n === 1 ? '23:59:59' : '00:00:00', { req: n === 1 }),
]
const periodChecks: Check[] = [
  (v) => (String(v.p1Begin) >= String(v.p1End) ? ['p1End', 'La franja 1 debe terminar después de empezar.'] : undefined),
  (v) =>
    String(v.p2End) !== '00:00:00' && String(v.p2Begin) >= String(v.p2End) ? ['p2End', 'La franja 2 debe terminar después de empezar.'] : undefined,
]
const cameras = (): Field => ({ kind: 'channels', id: 'cameras', label: 'Canales', required: true })
const loopMode = () => choice('mode', 'Modo', opts(['0', 'Repetir cada intervalo'], ['1', 'Una sola vez']))

export const RULE_TYPES: RuleType[] = [
  // Fatiga y tiempo de conducción
  T({
    id: 1, key: 'fatigue', name: 'Conducción fatigada', group: 'fatiga', priority: 'alta', ownVoice: false,
    fields: [
      num('travelTime', 'Tiempo máximo de conducción', { req: true, min: 1, max: 999, def: 240, unit: 'min' }),
      num('restTime', 'Descanso mínimo', { req: true, min: 1, max: 999, def: 20, nonZero: true, unit: 'min' }),
      num('minSpeed', 'Velocidad mínima para contar', { ...SPEED, req: true, def: 0 }),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' }),
      sw('driverWork', 'Contar el tiempo por conductor'),
      sw('driverRest', 'Contar el descanso por conductor'),
      sw('driverSign', 'Exigir tarjeta de conductor'),
      choice('warningAlarm', 'Tipo', opts(['0', 'Alarma'], ['1', 'Alerta temprana'])),
      ...levelFields('fat', 'min', 999).map((f) => ({ ...f, showIf: (v: Values) => v.warningAlarm === '0' && (f.showIf ? f.showIf(v) : true) }) as Field),
      sw('doubled4Night', 'Horario nocturno distinto'),
      time('nightBegin', 'Noche: inicio', '22:00:00', { showIf: (v) => v.doubled4Night === true }),
      time('nightEnd', 'Noche: fin', '06:00:00', { showIf: (v) => v.doubled4Night === true }),
      choice('daytimeNight', 'Fatiga diurna o nocturna', opts(['0', 'No agregar'], ['1', 'Fatiga diurna'], ['2', 'Fatiga nocturna'])),
    ],
    checks: [(v) => (v.doubled4Night === true && v.nightEnd === '00:00:00' ? ['nightEnd', 'La hora de fin nocturna no puede ser 00:00:00.'] : undefined)],
  }),
  T({
    id: 41, key: 'fatigueSingle', name: 'Fatiga por infracción única', group: 'fatiga', priority: 'alta', ownVoice: true,
    fields: [
      num('durationTimeLow', 'Duración de infracción leve', { req: true, min: 1, max: 60, def: 10, unit: 'min' }),
      num('durationTimeNormal', 'Duración de infracción general', { req: true, min: 1, max: 60, def: 20, unit: 'min' }),
      num('durationTimeHight', 'Duración de infracción grave', { req: true, min: 1, max: 60, def: 30, unit: 'min' }),
      txt('voiceLow', 'Voz de infracción leve', 250, { to: 'text' }),
      txt('voiceNormal', 'Voz de infracción general', 250, { to: 'text' }),
      txt('voiceHigh', 'Voz de infracción grave', 250, { to: 'text' }),
    ],
  }),
  T({ id: 42, key: 'vehicleRunningTimeout', name: 'Conducción continua excedida', group: 'fatiga', priority: 'media', fields: [num('drivingTime', 'Tiempo máximo de marcha', { req: true, min: 1, max: 1440, def: 480, unit: 'min' })] }),

  // Límites de velocidad
  T({
    id: 4, key: 'areaSpeed', name: 'Velocidad en zona', group: 'velocidad', priority: 'alta',
    fields: [
      zone(),
      ...speedPair(),
      lastTime(),
      choice('priority', 'Prioridad', PRIORITY, '1'),
      sw('issueMaxSpeed', 'Enviar el límite al vehículo'),
      num('basicSpeedLimit', 'Límite básico', { ...SPEED, req: true, def: 80 }),
      ...warning(),
    ],
    checks: speedChecks,
  }),
  T({
    id: 11, key: 'linerangelimit', name: 'Velocidad por tramos de ruta', group: 'velocidad', priority: 'alta',
    fields: [
      zone('Ruta', 'line'),
      rows('sections', 'Tramos de la ruta', [
        { id: 'start', label: 'Posición inicial (m)', min: 0 },
        { id: 'end', label: 'Posición final (m)', min: 0 },
        { id: 'min', label: 'Velocidad mínima', min: 0, max: 999 },
        { id: 'max', label: 'Velocidad máxima', min: 0, max: 999 },
        { id: 'radius', label: 'Radio (m)', min: 1, max: 99999 },
      ]),
      lastTime(),
      choice('priority', 'Prioridad', PRIORITY, '1'),
      sw('downVehicle', 'Enviar la velocidad al vehículo'),
      ...warning(),
    ],
  }),
  T({
    id: 14, key: 'roadGrade', name: 'Velocidad por clase de vía', group: 'velocidad', priority: 'media', china: true,
    fields: [
      ...['highway:Autopista', 'cityhighway:Vía rápida urbana', 'state:Carretera nacional', 'provincial:Carretera provincial', 'county:Carretera de condado', 'township:Carretera local', 'other:Otras vías', 'nine:Vías de nivel nueve'].map((p) => {
        const [id = '', label = ''] = p.split(':')
        return num(id, label, { ...SPEED, req: true })
      }),
      num('lastTime', 'Tolerancia', { req: true, min: 0, max: 600, unit: 's' }),
      ...warning(),
      num('warningInterval', 'Intervalo entre avisos', { req: true, min: 1, max: 9999, unit: 's' }),
      choice('roadServiceType', 'Proveedor de mapa de vías', ROAD_SERVICE, '0'),
    ],
  }),
  T({
    id: 5, key: 'periodSpeed', name: 'Velocidad por horario', group: 'velocidad', priority: 'alta',
    fields: [
      choice('periodKind', 'Tipo de regla', opts(['0', 'Exceso por horario'], ['1', 'Exceso nocturno'], ['2', 'Operación de madrugada'], ['3', 'No circular de noche'])),
      choice('limitType', 'Tipo de límite', opts(['0', 'Fijo'], ['1', '% de la ficha del vehículo'], ['2', '% reportado por el equipo'], ['3', 'Por clase de vía'], ['4', '% por clase de vía'])),
      num('maxSpeed', 'Velocidad máxima', { ...SPEED, req: true, def: 5, showIf: MAX_IF_FIXED }),
      num('minSpeed', 'Velocidad mínima', { ...SPEED, def: 0, showIf: MAX_IF_FIXED }),
      num('timeLast', 'Duración mínima del exceso', { min: 0, max: 6000, def: 0, unit: 's' }),
      num('speedPercentage', 'Porcentaje', { min: 0, max: 100, def: 0, unit: '%', showIf: (v) => v.limitType === '1' || v.limitType === '2' || v.limitType === '4' }),
      num('alarmInterval', 'Intervalo entre alarmas', { min: 0, max: 120, def: 0, unit: 'min' }),
      sw('dateRange', 'Limitar a un rango de fechas'),
      date('beginDate', 'Desde', undefined, { showIf: (v) => v.dateRange === true }),
      date('endDate', 'Hasta', undefined, { showIf: (v) => v.dateRange === true }),
      choice('roadServiceType', 'Proveedor de mapa de vías', ROAD_SERVICE, '0', { showIf: (v) => v.limitType === '3' || v.limitType === '4' }),
    ],
    checks: [
      orderCheck('minSpeed', 'maxSpeed', 'La mínima no puede superar a la máxima.', MAX_IF_FIXED),
      (v) => (v.dateRange === true && String(v.beginDate) > String(v.endDate) ? ['endDate', 'La fecha final no puede ser anterior a la inicial.'] : undefined),
    ],
  }),
  T({
    id: 58, key: 'roadClass', name: 'Velocidad por nivel de vía', group: 'velocidad', priority: 'media', china: true,
    fields: [
      choice('periodKind', 'Tipo de regla', opts(['0', 'Exceso por horario'], ['1', 'Exceso nocturno'], ['2', 'Operación de madrugada'], ['3', 'No circular de noche'])),
      ...['highway:Autopista', 'cityhighway:Vía rápida urbana', 'state:Carretera nacional', 'provincial:Carretera provincial', 'county:Carretera de condado', 'township:Carretera local', 'other:Otras vías', 'nine:Vías de nivel nueve'].map((p) => {
        const [id = '', label = ''] = p.split(':')
        return num(id, label, { ...SPEED, req: true })
      }),
      sw('dateRange', 'Limitar a un rango de fechas'),
      date('beginDate', 'Desde', undefined, { showIf: (v) => v.dateRange === true }),
      date('endDate', 'Hasta', undefined, { showIf: (v) => v.dateRange === true }),
      choice('roadServiceType', 'Proveedor de mapa de vías', ROAD_SERVICE, '0'),
    ],
    checks: [(v) => (v.dateRange === true && String(v.beginDate) > String(v.endDate) ? ['endDate', 'La fecha final no puede ser anterior a la inicial.'] : undefined)],
  }),
  T({
    id: 39, key: 'overspeed', name: 'Exceso de velocidad clasificado', group: 'velocidad', priority: 'media', china: true, ownVoice: true,
    fields: overspeedFields(300),
  }),
  T({
    id: 40, key: 'nightOverspeed', name: 'Exceso de velocidad nocturno clasificado', group: 'velocidad', priority: 'media', china: true, ownVoice: true,
    fields: overspeedFields(300),
  }),
  T({
    id: 15, key: 'abnormalPosition', name: 'Posición anormal', group: 'velocidad', priority: 'media',
    fields: [
      num('intervalTime', 'Intervalo de tiempo', { req: true, min: 1, max: 999999, unit: 's' }),
      num('intervalDistance', 'Distancia mínima', { req: true, min: 1, max: 999999, nonZero: true, unit: 'm' }),
      ...levelsTimeDist('pos'),
    ],
  }),
  T({ id: 55, key: 'overMileageLevelAlarm', name: 'Kilometraje de operación excedido', group: 'velocidad', priority: 'baja', china: true, fields: [num('operatingMileage', 'Kilometraje de operación', { req: true, min: 1, max: 3000, unit: 'km' })] }),
  T({
    id: 56, key: 'emergencyButtonLevel', name: 'Botón de emergencia por niveles', group: 'velocidad', priority: 'baja', china: true,
    fields: [num('levelOne', 'Nivel 1', { req: true, min: 0, max: 1440, unit: 'min' }), num('levelTwo', 'Nivel 2', { req: true, min: 0, max: 1440, unit: 'min' })],
    checks: [orderCheck('levelOne', 'levelTwo', 'El nivel 1 no puede superar al nivel 2.')],
  }),

  // Sensores y dispositivo
  T({ id: 31, key: 'OverrunReminder', name: 'Recordatorio de sobrecarga de canales', group: 'sensores', priority: 'media', light: true, fields: [cameras()] }),
  T({
    id: 19, key: 'accAbnormal', name: 'ACC anormal', group: 'sensores', priority: 'media',
    fields: [num('intervalTime', 'Duración', { req: true, min: 1, max: 9999, unit: 'min' }), num('intervalDistance', 'Umbral de velocidad', { req: true, min: 1, max: 999, unit: 'km/h' })],
  }),
  T({ id: 25, key: 'alarmBlackscreen', name: 'Alarma de pantalla negra', group: 'sensores', priority: 'baja', light: true }),
  T({
    id: 6, key: 'parkingTooLong', name: 'Estacionamiento prolongado', group: 'sensores', priority: 'alta',
    fields: [
      zone('Zona o ruta', 'area'),
      choice('zoneKind', 'Tipo de zona', opts(['1', 'Zona personalizada'], ['3', 'Línea'])),
      num('lineWidth', 'Ancho de la línea', { req: true, min: 1, max: 99999, def: 100, unit: 'm', showIf: (v) => v.zoneKind === '3' }),
      num('parkTime', 'Tiempo detenido', { req: true, min: 60, max: 9999, def: 60, unit: 's' }),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' }),
    ],
  }),
  T({ id: 20, key: 'positionAbnormal', name: 'Sin reporte de posición', group: 'sensores', priority: 'media', fields: [num('intervalTime', 'Tiempo sin reportar', { req: true, min: 1, max: 99999, unit: 'min' })] }),
  T({
    id: 21, key: 'offlineAbnormal', name: 'Equipo fuera de línea', group: 'sensores', priority: 'media',
    fields: [
      choice('offlineKind', 'Tipo', opts(['0', 'Fuera de línea prolongado'], ['1', 'Fuera de línea anormal']), '0', { to: 'armType' }),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { showIf: (v) => v.offlineKind === '1' }),
      num('speed', 'Velocidad', { min: 0, max: 999, def: 0, unit: 'km/h', showIf: (v) => v.offlineKind === '1' }),
      num('intervalTime', 'Tiempo fuera de línea', { req: true, min: 1, max: 99999, unit: 'min' }),
    ],
  }),

  // Identidad del conductor
  T({
    id: 17, key: 'driverCheck', name: 'Verificación de conductor', group: 'identidad', priority: 'media', china: true, ownVoice: true,
    fields: [
      choice('alarmType', 'Método', opts(['1', 'Tarjeta magnética'], ['4', 'Captura automática DSM'], ['8', 'Inspección de identidad'])),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' }),
      num('alarmTimes', 'Canal de captura', { req: true, min: 1, max: 16 }),
      num('alarmNumber', 'Reintentos', { req: true, min: 1, max: 99 }),
      num('alarmOk', 'Coincidencia mínima de acierto', { req: true, min: 0, max: 100, unit: '%' }),
      num('alarmFail', 'Coincidencia máxima de fallo', { req: true, min: 0, max: 100, unit: '%' }),
      txt('voiceOk', 'Voz de acierto', 250, { to: 'text' }),
      txt('voiceFail', 'Voz de fallo', 250, { to: 'text' }),
    ],
    checks: [orderCheck('alarmFail', 'alarmOk', 'El umbral de fallo no puede superar al de acierto.')],
  }),
  T({
    id: 22, key: 'driverCheckAuto', name: 'Verificación periódica de conductor', group: 'identidad', priority: 'media', china: true, ownVoice: true,
    fields: [
      num('alarmType', 'Intervalo de verificación', { req: true, min: 180, max: 3600, unit: 's' }),
      choice('matchType', 'Tipo de coincidencia', opts(['0', 'Todos'], ['1', 'Solo conductor registrado'])),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' }),
      num('alarmTimes', 'Canal de captura', { req: true, min: 1, max: 16 }),
      num('alarmNumber', 'Reintentos', { req: true, min: 1, max: 99 }),
      num('alarmOk', 'Coincidencia mínima de acierto', { req: true, min: 0, max: 100, unit: '%' }),
      num('alarmFail', 'Coincidencia máxima de fallo', { req: true, min: 0, max: 100, unit: '%' }),
      txt('voiceOk', 'Voz de acierto', 250, { to: 'text' }),
      txt('voiceFail', 'Voz de fallo', 250, { to: 'text' }),
    ],
    checks: [orderCheck('alarmFail', 'alarmOk', 'El umbral de fallo no puede superar al de acierto.')],
  }),

  // Zonas y rutas
  T({
    id: 2, key: 'forbidInto', name: 'Entrada prohibida a zona', group: 'zonas', priority: 'alta',
    fields: [zone(), ioFields(), num('entryTime', 'Tolerancia de permanencia', { min: 0, max: 60, def: 0, unit: 'min' })].flat(),
  }),
  T({ id: 3, key: 'forbidOut', name: 'Salida prohibida de zona', group: 'zonas', priority: 'alta', fields: [zone(), ioFields()].flat() }),
  T({
    id: 7, key: 'lineOffset', name: 'Desvío de ruta', group: 'zonas', priority: 'alta',
    fields: [zone('Ruta', 'line'), ...speedPair(), bandRadius('Desvío permitido'), lastTime(), num('offsetTime', 'Tiempo de desvío', { min: 0, max: 99999, def: 0, unit: 's' })],
    checks: [orderCheck('minSpeed', 'maxSpeed', 'La mínima no puede superar a la máxima.')],
  }),
  T({
    id: 12, key: 'keypoint', name: 'Punto o ruta clave', group: 'zonas', priority: 'media',
    fields: [choice('keyType', 'Tipo', opts(['1', 'Punto clave'], ['4', 'Línea clave'])), zone('Punto o línea', 'point'), bandRadius('Radio'), choice('type', 'Reportar al pasar', YES_NO, '1')],
  }),
  T({ id: 27, key: 'fenceLineRule', name: 'Valla de línea', group: 'zonas', priority: 'baja', light: true, fields: [zone('Línea de valla', 'line', { id: 'lineId' })] }),
  T({
    id: 28, key: 'gatherAlarmRule', name: 'Concentración de vehículos', group: 'zonas', priority: 'media', noAssign: true,
    fields: [zone(), num('lastTime', 'Número de vehículos', { req: true, min: 1, max: 9999 })],
  }),
  T({
    id: 29, key: 'hotAreaAlarmRule', name: 'Zona de alta actividad', group: 'zonas', priority: 'media', noAssign: true,
    fields: [
      zone(),
      choice('warningType', 'Aviso como', opts(['0', 'Alerta'], ['1', 'Alarma'])),
      choice('warningLevel', 'Nivel', opts(['0', 'Normal'], ['1', 'Alto'])),
      num('warningEmpty', 'Vehículos vacíos', { min: 0, max: 9999, def: 0 }),
      num('warningStop', 'Vehículos detenidos', { min: 0, max: 9999, def: 0 }),
      num('overallQuantity', 'Cantidad total', { min: 0, max: 9999, def: 0 }),
      num('heavyVehicles', 'Vehículos pesados', { min: 0, max: 9999, def: 0 }),
      num('vehicleSpeed', 'Velocidad', { min: 0, max: 999, def: 0, unit: 'km/h' }),
      choice('warningCondition', 'Condiciones', opts(['0', 'Cualquiera (O)'], ['1', 'Todas (Y)'])),
    ],
    checks: [notAllZero(['warningEmpty', 'warningStop', 'overallQuantity', 'heavyVehicles', 'vehicleSpeed'], 'Indica al menos una condición mayor que cero.')],
  }),
  T({
    id: 49, key: 'nonKeyAreas', name: 'Zonas no clave', group: 'zonas', priority: 'baja', disabled: true, noAssign: true,
    fields: [num('maximumQuantity', 'Cantidad máxima', { req: true, min: 1, max: 9999 }), num('rangeRadius', 'Radio', { req: true, min: 1, max: 99999, unit: 'm' })],
  }),
  T({ id: 52, key: 'collisionAlarmRule', name: 'Colisión por desplazamiento', group: 'zonas', priority: 'baja', noAssign: true, fields: [zone(), num('displacementDistance', 'Distancia de desplazamiento', { req: true, min: 1, max: 9999, unit: 'm' })] }),
  T({ id: 34, key: 'wayPointStatistics', name: 'Estadística de paso por punto', group: 'zonas', priority: 'baja', fields: [zone('Punto clave', 'point'), bandRadius('Radio')] }),
  T({ id: 36, key: 'crossRegionalInfo', name: 'Operación entre regiones', group: 'zonas', priority: 'baja', china: true, fields: [zone('Punto', 'point'), num('radius', 'Radio', { req: true, min: 20, max: 99999, unit: 'm' })] }),
  T({
    id: 46, key: 'inAndoutEpidemicArea', name: 'Entrada o salida de zona de riesgo sanitario', group: 'zonas', priority: 'baja', china: true,
    fields: [txt('highRisk', 'Zonas de riesgo alto', 250, { req: true, hint: 'Una por línea o separadas por punto y coma, sin «|».' }), txt('mediumRisk', 'Zonas de riesgo medio', 250)],
  }),
  T({
    id: 47, key: 'comingEpidemicArea', name: 'Procedencia de zona de riesgo sanitario', group: 'zonas', priority: 'baja', china: true,
    fields: [txt('region', 'Provincia, ciudad o distrito', 120, { req: true }), num('days', 'Días en la zona de riesgo', { req: true, min: 1, max: 99, def: 14, unit: 'días' })],
  }),
  T({
    id: 50, key: 'illegalBoardingAlighting', name: 'Ascenso o descenso no autorizado', group: 'zonas', priority: 'baja', china: true,
    fields: [choice('boardKind', 'Tipo', opts(['0', 'Ascenso no autorizado'], ['1', 'Descenso no autorizado'])), zone()],
  }),

  // Alarmas
  T({
    id: 13, key: 'alarmMotion', name: 'Vinculación de alarmas', group: 'alarmas', priority: 'alta', light: true,
    fields: [
      alarmIds(32, { label: 'Tipos de alarma que activan la regla' }),
      choice('completed', 'Adjunto completo', YES_NO, '0'),
      choice('autoHandle', 'Atender automáticamente', YES_NO, '0'),
      txt('handleUser', 'Usuario que atiende', 20, { showIf: (v) => v.autoHandle === '1' }),
      sw('rReport', 'Generar informe de atención'),
      choice('handleWay', 'Forma de atención', opts(['2', 'Entrega de voz'], ['3', 'Teléfono'], ['4', 'Recordatorio'], ['5', 'Falso positivo'], ['6', 'Otra'], ['8', 'Confirmar']), '4'),
    ],
  }),
  T({
    id: 16, key: 'alarmRule', name: 'Alarmas repetidas por nivel', group: 'alarmas', priority: 'media',
    fields: [alarmIds(32), num('alarmTimes', 'Dentro de', { req: true, min: 1, max: 99999, unit: 's' }), num('alarmNumber', 'Número de veces', { req: true, min: 1, max: 999 })],
  }),
  T({
    id: 24, key: 'alarmReminder', name: 'Recordatorio de alarma sin atender', group: 'alarmas', priority: 'media', light: true,
    fields: [alarmIds(32), num('timeout', 'Tiempo máximo de atención', { req: true, min: 180, max: 86400, unit: 's' })],
  }),
  T({
    id: 26, key: 'platformAlarmLevel', name: 'Nivel de alarma de plataforma', group: 'alarmas', priority: 'media', light: true,
    fields: [
      choice('level', 'Nivel', opts(['1', 'Nivel 1'], ['2', 'Nivel 2'], ['3', 'Nivel 3'])),
      alarmIds(32),
      num('speed', 'Velocidad de referencia', { req: true, min: 0, max: 999, unit: 'km/h' }),
      choice('sizeType', 'Comparación', SIZE, '1'),
    ],
  }),
  T({
    id: 32, key: 'alarmMask', name: 'Enmascarar alarmas en zona', group: 'alarmas', priority: 'media', light: true,
    fields: [alarmIds(32), zone(), choice('shieldArea', 'Dónde se enmascaran', opts(['0', 'Fuera de la zona'], ['1', 'Dentro de la zona']), '1')],
  }),
  T({
    id: 33, key: 'falsePositive', name: 'Marca de falso positivo', group: 'alarmas', priority: 'baja', light: true,
    fields: [choice('idling', 'Criterio de parada', opts(['0', 'Parada ajustable con sub-reporte'], ['1', 'Parada ajustable'], ['2', 'Sin detalle verificado']), '0', { to: 'armType' })],
  }),
  T({ id: 43, key: 'threeLevelRiskRule', name: 'Riesgo de tres niveles', group: 'alarmas', priority: 'baja', china: true, light: true, fields: [num('time', 'Tiempo', { req: true, min: 1, max: 99999, unit: 'min' })] }),
  T({
    id: 44, key: 'alarmClassifiedHandling', name: 'Atención de alarma por clasificación', group: 'alarmas', priority: 'baja', light: true,
    fields: [alarmIds(1, { label: 'Tipo de alarma' }), num('level1', 'Tiempo límite del nivel 1', { req: true, min: 1, max: 99999, def: 30, unit: 'min' }), num('level2', 'Tiempo límite del nivel 2', { req: true, min: 1, max: 99999, def: 30, unit: 'min' })],
  }),
  T({ id: 45, key: 'noTravelRules', name: 'Prohibición de circulación (Chuanbiao)', group: 'alarmas', priority: 'baja', china: true, light: true, fields: [num('time', 'Tiempo', { req: true, min: 1, max: 99999, unit: 'min' })] }),
  T({ id: 48, key: 'noTravelRulesHeiBiao', name: 'Prohibición de circulación (Heibiao)', group: 'alarmas', priority: 'baja', china: true, light: true, fields: [num('time', 'Tiempo', { req: true, min: 1, max: 99999, unit: 'min' })] }),
  T({ id: 35, key: 'fiveLevelAlarm', name: 'Alarma de cinco niveles', group: 'alarmas', priority: 'baja', china: true, disabled: true, light: true, fields: [num('time', 'Tiempo', { req: true, min: 1, max: 99999, unit: 'min' })] }),
  T({
    id: 53, key: 'alarmFrequent', name: 'Alarmas frecuentes', group: 'alarmas', priority: 'media', light: true,
    fields: [
      alarmIds(32),
      num('level', 'Nivel', { req: true, min: 1, max: 5 }),
      num('withinTime', 'Dentro de (tiempo)', { min: 0, max: 9999, def: 0, unit: 's' }),
      num('withinMileage', 'Dentro de (distancia)', { min: 0, max: 9999, def: 0, unit: 'm' }),
      num('similarAlarmsExceed', 'Alarmas similares que se superan', { req: true, min: 1, max: 999 }),
    ],
    checks: [notAllZero(['withinTime', 'withinMileage'], 'Indica un tiempo o una distancia.')],
  }),

  // Tareas programadas
  T({
    id: 9, key: 'timerRecording', name: 'Grabación programada', group: 'programadas', priority: 'media', light: true,
    fields: [...period(1), ...period(2), cameras(), choice('streamType', 'Flujo', opts(['0', 'Principal'], ['1', 'Secundario'])), choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' })],
    checks: periodChecks,
  }),
  T({
    id: 8, key: 'timingPicture', name: 'Fotografía programada', group: 'programadas', priority: 'media', light: true,
    fields: [
      ...period(1), ...period(2),
      choice('modeType', 'Modo', opts(['1', 'Circular'], ['2', 'Independiente'])),
      cameras(),
      num('interval', 'Intervalo', { req: true, min: 2, max: 9999, unit: 's' }),
      choice('resolution', 'Resolución', opts(['0', 'Mínima'], ['1', '320×240'], ['2', '640×480'], ['3', '800×600'], ['4', '1024×768'], ['5', 'QCIF'], ['6', 'CIF'], ['7', 'HALF D1'], ['8', 'D1'], ['255', 'Máxima']), '3'),
      choice('idling', 'Estado del motor (ACC)', IDLING, '0', { to: 'armType' }),
      choice('status', 'Estado del vehículo', opts(['1', 'En línea'], ['2', 'Conduciendo'])),
      txt('remark', 'Notas', 200, { multiline: true }),
    ],
    checks: periodChecks,
  }),
  T({
    id: 10, key: 'wifiDownload', name: 'Descarga por Wi-Fi', group: 'programadas', priority: 'media', light: true,
    fields: [
      ...period(1), ...period(2),
      choice('downType', 'Qué descargar', opts(['1', 'Todo'], ['2', 'Video'], ['3', 'Fotos'], ['4', 'Registro de alarmas'], ['5', 'Fotos de alarma'])),
      alarmIds(32, { showIf: (v) => v.downType === '4' || v.downType === '5' }),
    ],
    checks: periodChecks,
  }),
  T({
    id: 30, key: 'timingTts', name: 'Mensaje de voz programado', group: 'programadas', priority: 'media', light: true,
    fields: [
      loopMode(),
      num('interval', 'Intervalo', { req: true, min: 60, max: 86399, def: 60, unit: 's', showIf: (v) => v.mode === '0' }),
      date('beginDate', 'Desde'),
      date('endDate', 'Hasta'),
      txt('message', 'Texto del mensaje', 250, { req: true, multiline: true, to: 'text' }),
    ],
    checks: [(v) => (String(v.beginDate) > String(v.endDate) ? ['endDate', 'La fecha final no puede ser anterior a la inicial.'] : undefined)],
  }),
  T({
    id: 37, key: 'customizedInfo', name: 'Información personalizada programada', group: 'programadas', priority: 'baja', china: true, light: true,
    fields: [
      loopMode(),
      num('interval', 'Intervalo', { req: true, min: 60, max: 86399, def: 60, unit: 's', showIf: (v) => v.mode === '0' }),
      choice('informationType', 'Tipo de información', opts(['0', 'Texto'], ['1', 'Estado vial'], ['2', 'Clima'], ['3', 'Emergencia'], ['4', 'Bienestar'], ['5', 'Crédito de la empresa'], ['6', 'Crédito del conductor'])),
      txt('message', 'Texto', 250, { req: true, multiline: true, to: 'text' }),
    ],
  }),

  // Otras
  T({ id: 18, key: 'temporaryRoad', name: 'Ruta temporal', group: 'otras', priority: 'baja', china: true, light: true, fields: [zone('Ruta', 'line')] }),
  T({
    id: 23, key: 'accessory', name: 'Accesorio: adquisición de alarmas', group: 'otras', priority: 'media', light: true,
    fields: [alarmIds(32), choice('completed', 'Adquisición automática', YES_NO, '1'), num('delay', 'Retardo', { min: 0, max: 99999, def: 0, unit: 's' })],
  }),
  T({
    id: 38, key: 'dueReminder', name: 'Recordatorio de vencimiento', group: 'otras', priority: 'media', light: true,
    fields: [dueTypes()],
  }),
  T({
    id: 51, key: 'expirationReminder', name: 'Recordatorio de vencimiento con anticipación', group: 'otras', priority: 'media', light: true,
    fields: [dueTypes(), num('reminderDays', 'Días de anticipación', { req: true, min: 1, max: 365, def: 30, unit: 'días' })],
  }),
  T({ id: 54, key: 'outageProhibition', name: 'Prohibición de corte de energía', group: 'otras', priority: 'baja', light: true, fields: [txt('voice', 'Mensaje de voz', 250, { multiline: true, to: 'text' })] }),
  T({
    id: 57, key: 'passengerStatistics', name: 'Conteo de pasajeros', group: 'otras', priority: 'media', light: true,
    fields: [
      choice('internalLens', 'Lente interior', YES_NO, '0'),
      num('internalChannel', 'Canal del lente interior', { min: 1, max: 16, showIf: (v) => v.internalLens === '1', req: true }),
      choice('frontPassenger', 'Lente de pasajeros delanteros', YES_NO, '0'),
      num('frontChannel', 'Canal de pasajeros delanteros', { min: 1, max: 16, showIf: (v) => v.frontPassenger === '1', req: true }),
    ],
    checks: [(v) => (v.internalLens === '1' && v.frontPassenger === '1' && v.internalChannel === v.frontChannel ? ['frontChannel', 'Los dos canales deben ser distintos.'] : undefined)],
  }),
]

function overspeedFields(maxSeconds: number): Field[] {
  const grade = (suffix: string, label: string, graveMax = maxSeconds) => [
    num(`overrate${suffix}`, `${label}: exceso`, { req: true, min: 1, max: 100, unit: '%' }),
    num(`duration${suffix}`, `${label}: duración`, { req: true, min: 1, max: graveMax, unit: 's' }),
    txt(`voice${suffix}`, `${label}: voz`, 250, { to: 'text' }),
  ]
  return [...grade('Low', 'Leve'), ...grade('Normal', 'General'), ...grade('Hight', 'Grave', 3600)]
}

function ioFields(): Field[] {
  return [
    choice('ioIndex', 'Salida a activar', opts(['0', 'Ninguna'], ['1', 'IO1'], ['2', 'IO2'], ['3', 'IO3'], ['4', 'IO4'], ['5', 'IO5'], ['6', 'IO6']), '0'),
    choice('ioStatus', 'Estado de la salida', opts(['0', 'Abrir'], ['1', 'Cerrar']), '0', { showIf: (v) => v.ioIndex !== '0' }),
  ]
}

function dueTypes(): Field {
  return { kind: 'ids', id: 'dueTypes', label: 'Tipos de vencimiento (códigos)', max: 32, required: true, to: 'armType' }
}

export const RULE_TYPE_BY_ID = new Map(RULE_TYPES.map((t) => [t.id, t]))
export const RULE_TYPE_BY_KEY = new Map(RULE_TYPES.map((t) => [t.key, t]))
export const typeName = (id: number | string) => RULE_TYPE_BY_ID.get(Number(id))?.name ?? `Tipo ${id}`
export const groupLabel = (g: GroupId) => GROUPS.find((x) => x.id === g)?.label ?? g

/** Tipos que se ofrecen, filtrados por la configuración del servidor (`dataValue`: «-1» = todos o lista de ids). */
export function availableTypes(allowed: Set<number> | null): RuleType[] {
  return RULE_TYPES.filter((t) => !t.disabled && (allowed === null || allowed.has(t.id)))
}

export function parseAllowed(dataValue: string | number | undefined | null): Set<number> | null {
  const s = String(dataValue ?? '-1').trim()
  if (s === '' || s === '-1') return null
  return new Set(s.split(',').map((x) => Number(x)).filter((n) => Number.isInteger(n)))
}

export function matchesQuery(t: RuleType, q: string): boolean {
  const needle = normalize(q)
  return needle === '' || normalize(t.name).includes(needle) || normalize(groupLabel(t.group)).includes(needle)
}
