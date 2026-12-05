import { request } from '../../../../shared/api/client'
import { gw } from '../../../../shared/api/gw'

/**
 * Comandos de terminal por `{user}/2/74?Command=<N>&DevIDNO=<dev>` (doc 41, tabla 0.1, confirmado en el código del espejo
 * autenticado). Solo mocks en pruebas. Respuesta común `{result:int[,cmsserver:1]}`; el envío se aborta a los 70 s.
 */
export interface TerminalCommand {
  id: string
  /** Texto del menú contextual. */
  label: string
  command: number
  /** GET sin cuerpo (CentralAlarm) o POST con cuerpo de claves cortas. */
  method: 'GET' | 'POST'
  /** `toMap=1` (solo el envío de texto lo usa). */
  toMap?: boolean
  danger?: boolean
  /** Qué hace, en una frase, para la confirmación. */
  effect: string
  fields: TerminalField[]
  /** Arma el cuerpo a partir de los valores validados. */
  build: (v: Record<string, string>) => Record<string, unknown>
}

export interface TerminalField {
  key: string
  label: string
  kind: 'select' | 'number' | 'text' | 'textarea'
  options?: Array<{ value: string; label: string }>
  min?: number
  max?: number
  maxLength?: number
  required?: boolean
  hint?: string
}

const opt = (...pairs: Array<[string, string]>) => pairs.map(([value, label]) => ({ value, label }))

/** Opciones de `initAttributes` de LocationTrackingSetting (valor de `ATTR`). */
const TRACKING = opt(['0', 'Por intervalo de tiempo, con duración'], ['17', 'Por distancia, distancia continua'], ['1', 'Por intervalo de tiempo, distancia continua'], ['16', 'Por distancia, con duración'], ['255', 'Detener el seguimiento actual'])

export const TERMINAL_COMMANDS: TerminalCommand[] = [
  {
    id: 'callback', label: 'Llamada de retorno o monitoreo', command: 33792, method: 'POST',
    effect: 'Hace que el terminal llame al número indicado (o lo deja escuchar).',
    fields: [
      { key: 'Flag', label: 'Tipo', kind: 'select', options: opt(['0', 'Llamada GSM'], ['1', 'Monitoreo GSM'], ['128', 'Llamada VOIP'], ['129', 'Monitoreo VOIP']) },
      { key: 'PHONE', label: 'Teléfono', kind: 'text', maxLength: 19, required: true, hint: 'Menos de 20 dígitos.' },
    ],
    build: (v) => ({ Flag: Number(v.Flag), PHONE: v.PHONE }),
  },
  {
    id: 'tracking', label: 'Seguimiento de ubicación', command: 33282, method: 'POST',
    effect: 'Cambia cómo y por cuánto tiempo el terminal reporta su ubicación.',
    fields: [
      { key: 'ATTR', label: 'Atributos', kind: 'select', options: TRACKING },
      { key: 'TIBT', label: 'Intervalo de tiempo (s)', kind: 'number', min: 0, max: 65535, required: true },
      { key: 'POTR', label: 'Validez del seguimiento (s)', kind: 'number', min: 0, max: 999999999, required: true },
    ],
    build: (v) => ({ ATTR: Number(v.ATTR), TIBT: Number(v.TIBT), POTR: Number(v.POTR) }),
  },
  {
    id: 'vehicleCtl', label: 'Control del vehículo (puertas y circuitos)', command: 34048, method: 'POST', danger: true,
    effect: 'Envía la bandera de control al vehículo (puertas, aceite o circuitos).',
    fields: [{ key: 'CTLA', label: 'Bandera de control', kind: 'select', options: opt(['0', 'Desbloquear puerta / restaurar aceite'], ['1', 'Bloquear puerta / cortar aceite'], ['2', 'Restaurar circuitos'], ['3', 'Desconectar circuitos']) }],
    build: (v) => ({ CTLA: Number(v.CTLA) }),
  },
  {
    id: 'terminalCtl', label: 'Control de terminal', command: 33029, method: 'POST', danger: true,
    effect: 'Apaga, reinicia o restaura el terminal, o corta sus comunicaciones.',
    fields: [{ key: 'Command', label: 'Acción', kind: 'select', options: opt(['3', 'Apagar'], ['4', 'Reiniciar'], ['5', 'Restaurar configuración de fábrica'], ['6', 'Desactivar la comunicación de datos'], ['7', 'Desactivar todas las comunicaciones inalámbricas'], ['8', 'Despertar del modo dormir']) }],
    build: (v) => ({ Command: Number(v.Command) }),
  },
  {
    id: 'transparent', label: 'Transmisión transparente de datos', command: 35072, method: 'POST', danger: true,
    effect: 'Envía datos tal cual al terminal.',
    fields: [
      { key: 'CMT', label: 'Tipo de transmisión (0-255)', kind: 'number', min: 0, max: 255, required: true },
      { key: 'type', label: 'Formato del contenido', kind: 'select', options: opt(['1', 'Texto'], ['2', 'Hexadecimal']) },
      { key: 'content', label: 'Contenido', kind: 'textarea', maxLength: 512, required: true },
    ],
    build: (v) => ({ CMT: Number(v.CMT), [v.type === '2' ? 'CMC_HEX' : 'CMC']: v.content }),
  },
  { id: 'driver', label: 'Pedir la identidad del conductor', command: 34562, method: 'POST', effect: 'Pide al terminal los datos del conductor que inició sesión.', fields: [], build: () => ({}) },
  { id: 'props', label: 'Consultar propiedades del terminal', command: 33031, method: 'POST', effect: 'Consulta el modelo, versiones y SIM del terminal. No cambia nada.', fields: [], build: () => ({}) },
  { id: 'avprops', label: 'Consultar atributos de audio y video', command: 36867, method: 'POST', effect: 'Consulta la codificación de audio y video del terminal. No cambia nada.', fields: [], build: () => ({}) },
  { id: 'centralOk', label: 'Confirmar alarma (centro)', command: 35594, method: 'GET', effect: 'Confirma la alarma pendiente del vehículo.', fields: [], build: () => ({}) },
  { id: 'centralNo', label: 'Descartar alarma (centro)', command: 35595, method: 'GET', danger: true, effect: 'Descarta la alarma pendiente del vehículo.', fields: [], build: () => ({}) },
  { id: 'rollcall', label: 'Pasar lista', command: 33281, method: 'GET', effect: 'Pide al terminal que se reporte.', fields: [], build: () => ({}) },
]

export function validateTerminal(c: TerminalCommand, v: Record<string, string>): Record<string, string> {
  const errs: Record<string, string> = {}
  for (const f of c.fields) {
    const raw = (v[f.key] ?? (f.kind === 'select' ? f.options?.[0]?.value : '') ?? '').trim()
    if (f.required && raw === '') errs[f.key] = 'Este campo es obligatorio.'
    else if (f.kind === 'number' && raw !== '' && (!/^\d+$/.test(raw) || Number(raw) < (f.min ?? 0) || Number(raw) > (f.max ?? Infinity))) errs[f.key] = `Escribe un número entre ${f.min ?? 0} y ${f.max}.`
    else if (f.key === 'PHONE' && !/^\d+$/.test(raw)) errs[f.key] = 'Solo dígitos.'
    else if (f.maxLength && raw.length > f.maxLength) errs[f.key] = `Máximo ${f.maxLength} caracteres.`
  }
  if (c.id === 'transparent' && v.type === '2' && v.content && !/^([0-9a-fA-F]{2})+$/.test(v.content.replace(/\s/g, ''))) errs.content = 'Hexadecimal con pares de dígitos.'
  return errs
}

/** Envía el comando. 905 usa el id numérico de vehículo como `DevIDNO` (como `writeParams`). */
export function sendTerminal(devIdno: string, c: TerminalCommand, body: Record<string, unknown>) {
  const query: Record<string, string | number> = { Command: c.command, DevIDNO: devIdno, ...(c.toMap ? { toMap: 1 } : {}) }
  if (c.method === 'GET') return gw<{ result?: number } & Record<string, unknown> | undefined>('user', 2, 74, query)
  return request<{ result?: number } & Record<string, unknown> | undefined>('/api/gw/user/2/74', { method: 'POST', query, body, timeoutMs: 70_000 })
}
