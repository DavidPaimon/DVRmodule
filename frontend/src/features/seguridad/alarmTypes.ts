/**
 * Catálogo de tipos de alarma de seguridad activa: código del CMS → nombre en español.
 * Los nombres que llegan del CMS vienen en chino o traducidos a máquina; se mapea siempre por código.
 * Pares N / N+1 = nivel 1 / nivel 2; el nivel 3 tiene código propio (rango 12xx).
 */
export type AlarmGroupId =
  | 'adas'
  | 'dsm'
  | 'bsd'
  | 'tpms'
  | 'fd'
  | 'sp'
  | 'ide'
  | 'identity'
  | 'operation'
  | 'equipment'
  | 'other'

export interface AlarmType {
  code: number
  name: string
  group: AlarmGroupId
  /** Nivel de riesgo del evento; undefined = sin niveles (evento o alarma única). */
  level?: 1 | 2 | 3
}

export const ALARM_GROUP_LABEL: Record<AlarmGroupId, string> = {
  adas: 'Asistencia a la conducción (ADAS)',
  dsm: 'Comportamiento del conductor',
  bsd: 'Punto ciego',
  tpms: 'Presión de neumáticos',
  fd: 'Conducción brusca',
  sp: 'Posicionamiento satelital',
  ide: 'Detección inteligente',
  identity: 'Identificación del conductor',
  operation: 'Operación del vehículo',
  equipment: 'Fallo de equipo',
  other: 'Otras alarmas',
}

import { ALARM_NAMES_ES } from './alarmNames.es'
import { GENERATED_ALARMS } from './alarmNames.generated'

const TABLE = new Map<number, AlarmType>()

function add(group: AlarmGroupId, code: number, name: string, level?: 1 | 2 | 3): void {
  TABLE.set(code, { code, name, group, level })
}
/** Alarma con nivel 1 (código N) y nivel 2 (código N+1). */
function pair(group: AlarmGroupId, code: number, name: string): void {
  add(group, code, name, 1)
  add(group, code + 1, name, 2)
}
/** Tres niveles en códigos consecutivos. */
function trio(group: AlarmGroupId, code: number, name: string): void {
  add(group, code, name, 1)
  add(group, code + 1, name, 2)
  add(group, code + 2, name, 3)
}

// ADAS
pair('adas', 600, 'Colisión frontal')
pair('adas', 602, 'Salida de carril')
pair('adas', 604, 'Distancia de seguimiento corta')
pair('adas', 606, 'Colisión con peatones')
pair('adas', 608, 'Cambios de carril frecuentes')
pair('adas', 610, 'Incumplimiento de señales de tráfico')
pair('adas', 612, 'Obstáculo en la vía')
pair('adas', 614, 'Evento: señal de tráfico identificada')
pair('adas', 616, 'Evento: captura activa')
pair('adas', 542, 'Peatón junto al vehículo')
pair('adas', 700, 'Velocidad excesiva en curva')
pair('adas', 715, 'Fallo del sistema de asistencia')
pair('adas', 728, 'Cruce de intersección a alta velocidad')
pair('adas', 730, 'Cambio de carril sobre línea continua')
pair('adas', 732, 'Aviso de fallo del equipo')
pair('adas', 840, 'Colisión frontal a baja velocidad')
pair('adas', 530, 'Vehículo en lista negra')
pair('adas', 532, 'Vehículo en lista blanca')
pair('adas', 534, 'Vehículo autorizado')
pair('adas', 536, 'Vehículo no autorizado')
add('adas', 839, 'Objeto lanzado a la calzada')
add('adas', 1207, 'Colisión frontal', 3)
add('adas', 1208, 'Distancia de seguimiento corta', 3)
add('adas', 1209, 'Salida de carril', 3)
add('adas', 1210, 'Colisión con peatones', 3)
trio('adas', 1211, 'Punto ciego')
trio('adas', 1214, 'Límite de velocidad')
trio('adas', 1217, 'Límite de altura')
trio('adas', 1220, 'Límite de ancho')
trio('adas', 1223, 'Límite de peso')

// DSM
pair('dsm', 618, 'Fatiga')
pair('dsm', 620, 'Llamada telefónica')
pair('dsm', 622, 'Fumar')
pair('dsm', 624, 'Distracción')
pair('dsm', 626, 'Conductor anormal')
pair('dsm', 628, 'Evento: captura automática')
pair('dsm', 630, 'Evento: cambio de conductor')
pair('dsm', 639, 'Fallo de detección por gafas de sol')
pair('dsm', 641, 'Tarjeta IC del conductor anormal')
pair('dsm', 644, 'Beber agua')
pair('dsm', 702, 'Sin mirar al frente por mucho tiempo')
pair('dsm', 704, 'Sistema sin funcionar')
pair('dsm', 706, 'Cinturón desabrochado')
pair('dsm', 708, 'Conductor no detectado')
pair('dsm', 710, 'Ambas manos fuera del volante')
pair('dsm', 717, 'Fallo del monitoreo del conductor')
pair('dsm', 734, 'Cámara obstruida')
pair('dsm', 736, 'Conducción por sustitución')
pair('dsm', 738, 'Conducción en horas extra')
pair('dsm', 745, 'Una mano fuera del volante')
pair('dsm', 1226, 'Prueba de alcohol realizada')
pair('dsm', 1228, 'Prueba de alcohol omitida')
pair('dsm', 1230, 'Alcohol tras conducir')
pair('dsm', 1232, 'Conducción con alcohol')
add('dsm', 525, 'Uso del celular', 1)
add('dsm', 541, 'Uso del celular', 2)
add('dsm', 846, 'Conducción prolongada', 1)
add('dsm', 845, 'Conducción prolongada', 2)
add('dsm', 526, 'Evento: captura al encender')
add('dsm', 643, 'Evento: identificación del conductor')
add('dsm', 719, 'Identidad del conductor anormal')
add('dsm', 842, 'Evento: rostro del conductor capturado')
add('dsm', 843, 'Evento: regreso del conductor')
add('dsm', 844, 'Evento: falló la autenticación')
add('dsm', 847, 'Evento: autenticación correcta')
add('dsm', 1200, 'Fatiga', 3)
add('dsm', 1201, 'Distracción', 3)
add('dsm', 1202, 'Fumar', 3)
add('dsm', 1203, 'Llamada telefónica', 3)
add('dsm', 1204, 'Ambas manos fuera del volante', 3)
add('dsm', 1205, 'Cinturón desabrochado', 3)
add('dsm', 1206, 'Conductor anormal', 3)
add('dsm', 1434, 'Sin mirar al frente por mucho tiempo', 3)
add('dsm', 1435, 'Conductor no detectado', 3)

// Punto ciego
add('bsd', 633, 'Aproximación por detrás')
add('bsd', 634, 'Aproximación trasera izquierda')
add('bsd', 635, 'Aproximación trasera derecha')
trio('bsd', 747, 'Punto ciego derecho')

// Neumáticos
add('tpms', 632, 'Presión de neumáticos')
add('tpms', 6321, 'Sobrepresión de neumático')
add('tpms', 6322, 'Baja presión de neumático')
add('tpms', 6323, 'Temperatura alta de neumático')

// Conducción brusca
add('fd', 720, 'Aceleración brusca')
add('fd', 721, 'Frenada brusca')
add('fd', 722, 'Giro brusco')
add('fd', 723, 'Ralentí excesivo')
add('fd', 724, 'Motor apagado en marcha')
add('fd', 725, 'Marcha en punto muerto')
add('fd', 726, 'Vuelco')
add('fd', 1236, 'Vuelco del vehículo')
add('fd', 1242, 'Colisión')

// Posicionamiento satelital
add('sp', 727, 'Exceso de velocidad (umbral)')
add('sp', 744, 'Exceso de velocidad en la vía')

// Detección inteligente
add('ide', 527, 'Cinturón de pasajero sin verificar')
add('ide', 528, 'Cinturón de pasajero verificado')
add('ide', 529, 'Movimiento nocturno')
pair('ide', 740, 'Sobrecarga del vehículo')
pair('ide', 742, 'Pasajeros fuera de sitio')

// Identificación del conductor
add('identity', 511, 'Fallo de lectura de la tarjeta IC del conductor')
add('identity', 636, 'Identificación del conductor (plataforma)')
add('identity', 646, 'Identificación por comparación de tarjeta')
add('identity', 647, 'Identificación por comparación en ruta')
add('identity', 648, 'Identificación al encender')
add('identity', 649, 'Identificación al regresar')
add('identity', 664, 'Identidad no coincide (plataforma)')
add('identity', 686, 'Verificación dinámica (plataforma)')
add('identity', 696, 'Evento de identificación del conductor')
add('identity', 697, 'Identificación por rasgos faciales')
add('identity', 698, 'Resultado de verificación dinámica')
add('identity', 699, 'Resultado de comparación del conductor')

// Operación del vehículo
add('operation', 512, 'Exceso de velocidad')
add('operation', 513, 'Desvío de ruta')
add('operation', 514, 'Zona o tramo prohibido')
add('operation', 515, 'Accidente')
add('operation', 523, 'Inspección de operación del vehículo')
add('operation', 524, 'Inspección del comportamiento de conducción')

// Fallo de equipo
add('equipment', 516, 'Memoria principal anormal')
add('equipment', 517, 'Memoria de respaldo anormal')
add('equipment', 518, 'Señal de satélite anormal')
add('equipment', 519, 'Señal de comunicación anormal')
add('equipment', 520, 'Batería de respaldo con bajo voltaje')
add('equipment', 521, 'Fallo de la batería de respaldo')
add('equipment', 522, 'Fallo del módulo de la tarjeta IC')

// Otras alarmas frecuentes
add('other', 1, 'Alarma personalizada')
add('other', 2, 'Botón de emergencia')
add('other', 4, 'Pérdida de video')
add('other', 5, 'Cámara tapada')
add('other', 10, 'Error de disco')
add('other', 11, 'Exceso de velocidad')
add('other', 12, 'Salida de zona')
add('other', 15, 'Detección de movimiento')
add('other', 16, 'Alarma de encendido (ACC)')
add('other', 17, 'Equipo en línea')
add('other', 18, 'Pérdida de señal GPS')
add('other', 49, 'Conducción con fatiga')
add('other', 67, 'Equipo desconectado')
add('other', 174, 'Uso del celular')
add('other', 176, 'Fumar')
add('other', 404, 'Sin cinturón de seguridad')
add('other', 638, 'Adjunto de alarma cargado')
add('other', 688, 'Adjunto de alarma cargado')

// Resto de códigos del CMS (generado desde lang_es/lang_en): nombre del CMS en español o, si falta, traducción propia.
const GROUP_OF: Record<string, AlarmGroupId> = {
  adas: 'adas',
  dsm: 'dsm',
  bsd: 'bsd',
  tmps: 'tpms',
  fd: 'fd',
  sp: 'sp',
  ID: 'ide',
  safetyDriverIdentification: 'identity',
  safetyVehicleOperationMonitoring: 'operation',
  safetyEquipmentFailureMonitoring: 'equipment',
  adas_other: 'adas',
  aebs: 'adas',
}
const LEVEL_RE = /\s+Nivel\s+(uno|dos|3)\s*$/i
const LEVEL_OF: Record<string, 1 | 2 | 3> = { uno: 1, dos: 2, '3': 3 }

for (const [code, group, es] of GENERATED_ALARMS) {
  if (TABLE.has(code)) continue
  let name = ALARM_NAMES_ES[code] ?? es ?? ''
  let level: 1 | 2 | 3 | undefined
  const m = LEVEL_RE.exec(name)
  if (m) {
    level = LEVEL_OF[(m[1] as string).toLowerCase()]
    name = name.replace(LEVEL_RE, '')
  }
  const g = GROUP_OF[group] ?? 'other'
  TABLE.set(code, { code, name: name.trim() || `${ALARM_GROUP_LABEL[g]} (código ${code})`, group: g, level })
}

export const ALARM_TYPES: readonly AlarmType[] = [...TABLE.values()]

export function parseAlarmCode(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return undefined
  const m = /(\d+)\s*$/.exec(value.trim())
  return m ? Number(m[1]) : undefined
}

export function alarmType(code: unknown): AlarmType | undefined {
  const n = parseAlarmCode(code)
  return n === undefined ? undefined : TABLE.get(n)
}

/** Nombre sin nivel. Código desconocido → «Alarma tipo N» (nunca el texto chino del CMS). */
export function alarmName(code: unknown): string {
  const t = alarmType(code)
  if (t) return t.name
  const n = parseAlarmCode(code)
  return n === undefined ? 'Alarma sin tipo' : `Alarma tipo ${n}`
}

/** Nombre con nivel, p. ej. «Fatiga (nivel 2)». */
export function alarmLabel(code: unknown): string {
  const t = alarmType(code)
  return t?.level ? `${t.name} (nivel ${t.level})` : alarmName(code)
}

export function alarmGroup(code: unknown): AlarmGroupId | undefined {
  return alarmType(code)?.group
}

export function codesOfGroup(group: AlarmGroupId): number[] {
  return ALARM_TYPES.filter((t) => t.group === group).map((t) => t.code)
}

/** Valor del parámetro `type` del CMS: códigos separados por coma. */
export function typeParam(codes: number[]): string {
  return codes.join(',')
}

/** Categorías de los centros de evidencia (menú «subiaoSafety»). */
export const EVIDENCE_CATEGORY: Record<string, { title: string; groups: AlarmGroupId[] }> = {
  'subiao-abnormality-report': { title: 'Evidencia de comportamiento del conductor', groups: ['dsm'] },
  'subiao-tire-report': { title: 'Evidencia de presión de neumáticos', groups: ['tpms'] },
  'subiao-rear-report': { title: 'Evidencia de punto ciego', groups: ['bsd'] },
  'fierce-driving-report': { title: 'Evidencia de conducción brusca', groups: ['fd'] },
  'satellite-position-report': { title: 'Evidencia de posicionamiento satelital', groups: ['sp'] },
  'intelligent-testing-report': { title: 'Evidencia de detección inteligente', groups: ['ide'] },
  'driver-identification-evidence': { title: 'Evidencia de identificación del conductor', groups: ['identity'] },
  'vehicle-operation-monitoring-evidence': { title: 'Evidencia de operación del vehículo', groups: ['operation'] },
  'equipment-failure-monitoring-evidence': { title: 'Evidencia de fallo de equipo', groups: ['equipment'] },
  'fierce-driving-io-report': { title: 'Evidencia de alarmas de entradas y salidas (IO)', groups: ['other'] },
}

export function groupOptions(): Array<{ value: string; label: string }> {
  return [{ value: '', label: 'Todos los tipos' }, ...(Object.keys(ALARM_GROUP_LABEL) as AlarmGroupId[]).map((g) => ({ value: g, label: ALARM_GROUP_LABEL[g] }))]
}
