/**
 * Nombres de tipos de alarma. CMSV6 los arma en el cliente con `alarmTreeManager` (fuera del análisis), así que aquí solo
 * hay los tipos documentados; el resto se muestra como «Alarma tipo N» con el texto `desc` del servidor si lo trae.
 */
const NAMES: Record<number, string> = {
  113: 'Cambio de nivel de riesgo',
  149: 'Alarma de estado del vehículo',
  636: 'Reconocimiento facial', 686: 'Reconocimiento facial',
  646: 'Reconocimiento facial', 647: 'Reconocimiento facial', 648: 'Reconocimiento facial', 649: 'Reconocimiento facial',
  696: 'Reconocimiento facial', 697: 'Reconocimiento facial', 698: 'Reconocimiento facial',
  638: 'Adjunto recibido', 688: 'Adjunto recibido',
}

export function alarmName(kind: number, desc?: string): string {
  return NAMES[kind] ?? (desc && !/^SBAC=/i.test(desc) && desc.length <= 60 ? desc : `Alarma tipo ${kind}`)
}

/** Tipos que son avisos de adjunto, no alarmas. */
export const MEDIA_NOTICE_TYPES = new Set([638, 688])
/** Alarma de cambio de riesgo: `info 70` vehículo, `info 71` conductor. */
export const RISK_CHANGE_TYPE = 113
