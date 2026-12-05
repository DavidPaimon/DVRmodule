import { CHANNELS, type Field, type Check, type Values } from './form/schema'
import { num, sw, time, txt } from './form/builders'

export { CHANNELS }

export const NAME_FIELD: Field = txt('name', 'Nombre de la regla', 40, { req: true })

const camOn = (v: Values) => v.camera === true
const vidOn = (v: Values) => Number(v.video) > 0

/** Bloque «Más opciones» común a casi todas las reglas (horario, fotos, video, avisos, voz, repetición). */
export const MEDIA_FIELDS: Field[] = [
  time('timeBegin', 'Hora de inicio', '00:00:00'),
  time('timeEnd', 'Hora de fin', '23:59:59'),
  sw('camera', 'Guardar fotos al activarse'),
  { kind: 'channels', id: 'cameraCh', label: 'Canales con foto', required: true, showIf: camOn },
  num('video', 'Segundos de video a grabar', { min: 0, max: 1800, def: 0, unit: 's', hint: '0 = sin video; máximo 1800.' }),
  { kind: 'channels', id: 'videoCh', label: 'Canales con video', required: true, showIf: vidOn },
  txt('phone', 'Teléfonos para SMS', 250, { multiline: true, format: 'phones', hint: 'Separa varios con punto y coma.' }),
  txt('mail', 'Correos de aviso', 250, { multiline: true, format: 'emails', hint: 'Separa varios con punto y coma.' }),
  sw('notifySms', 'Avisar por SMS al contacto del vehículo'),
  sw('notifyVoice', 'Avisar por llamada al contacto del vehículo'),
  txt('voice', 'Mensaje de voz de la alarma', 250, { multiline: true, to: 'text' }),
  num('repeat', 'Repetir recordatorio cada', { min: 0, max: 30, def: 0, unit: 'min', hint: '0 = no repetir; máximo 30.' }),
]

export const SCOPE_FIELDS: Field[] = [
  sw('matchAll', 'Aplicar a todos los vehículos', false, { hint: 'Si se activa, los vehículos asignados no se evalúan aparte.' }),
  sw('globalShare', 'Compartir con toda la organización'),
]

export const MEDIA_IDS = new Set(MEDIA_FIELDS.map((f) => f.id))
export const SCOPE_IDS = new Set(SCOPE_FIELDS.map((f) => f.id))

export const toSeconds = (hms: string): number => {
  const [h = 0, m = 0, s = 0] = hms.split(':').map(Number)
  return h * 3600 + m * 60 + s
}

export const timeRangeCheck: Check = (v) =>
  toSeconds(String(v.timeEnd ?? '')) === 0 ? ['timeEnd', 'La hora de fin no puede ser 00:00:00; usa 23:59:59 para llegar al final del día.'] : undefined
