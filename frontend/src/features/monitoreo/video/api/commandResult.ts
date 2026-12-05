import { ApiError } from '../../../../shared/api/ApiError'

/** Resultado de un comando por equipo (se muestra en el diálogo de confirmación). */
export interface DeviceResult {
  devIdno: string
  ok: boolean
  message: string
}

/**
 * Códigos `result` de los servidores C++ (`cmsserver:1`), tomados de `getServerErrorMessage` de `public.js` del espejo
 * autenticado. Texto propio en español (no se copia la traducción automática del CMS).
 */
export const SERVER_CODES: Record<number, string> = {
  1: 'El servidor tuvo un error interno.',
  2: 'No tienes permiso para esta operación.',
  3: 'Parámetros incorrectos.',
  4: 'Error de base de datos del servidor.',
  5: 'La información no existe.',
  6: 'Error desconocido del servidor.',
  7: 'El nombre ya está en uso.',
  21: 'El equipo no existe en el servidor.',
  22: 'El equipo no respondió.',
  23: 'El equipo está fuera de línea.',
  24: 'El equipo está en una conversación con otro cliente.',
  25: 'El equipo no tiene servidor de reenvío de medios.',
  26: 'Se interrumpió la conexión con el equipo.',
  27: 'No hay ruta de almacenamiento definida.',
  28: 'El equipo se está actualizando.',
  29: 'El archivo de actualización no es correcto.',
  30: 'La versión del archivo de actualización es demasiado baja.',
  31: 'Falló la verificación del archivo de actualización.',
  32: 'El canal no existe en el equipo.',
  33: 'No se pudo tomar la foto.',
  34: 'No hay espacio suficiente en el disco del equipo.',
  35: 'El archivo tiene la misma versión que el equipo; no se actualizó.',
  36: 'El archivo de actualización no existe o está dañado.',
  37: 'Falló la verificación CRC del archivo de actualización.',
  38: 'No se puede actualizar desde la versión actual a la indicada.',
  39: 'Falló la actualización.',
  40: 'El equipo alcanzó su límite de sesiones simultáneas.',
  41: 'La sesión ya existe.',
  42: 'La sesión terminó.',
  43: 'El usuario del equipo no existe.',
  44: 'El equipo alcanzó su límite de usuarios.',
  45: 'El equipo no admite esta función.',
  46: 'El equipo respondió que falló.',
  47: 'El equipo respondió que el mensaje es incorrecto.',
  48: 'El equipo respondió que no lo admite.',
  61: 'El formato del archivo no es correcto.',
  62: 'El archivo no existe en el servidor.',
  63: 'El archivo ya se descargó completo.',
  64: 'El archivo se está descargando.',
  65: 'No se encontró video.',
  66: 'El archivo está en uso.',
  81: 'El usuario no existe.',
  82: 'La contraseña es incorrecta.',
  83: 'El nombre de usuario es incorrecto.',
  84: 'Error de prioridad del usuario.',
  101: 'Falló la conexión con el servidor.',
  102: 'El servidor se quedó sin espacio.',
  103: 'El servidor está ocupado.',
  104: 'El servidor no pudo crear el archivo.',
  105: 'El servicio de SMS no está iniciado.',
  106: 'No hay información del servidor para atender la solicitud.',
  107: 'El servidor está descargando.',
  108: 'Hay una actualización en curso.',
  109: 'El servidor no está en línea.',
  110: 'Se interrumpió la conexión con el servidor.',
}

export interface ResultOptions {
  /**
   * `2/7` (control de vehículo) trata `result:1` como «equipo fuera de línea» (`vehicleControl.js`); el resto de
   * comandos lo toman como error interno del servidor.
   */
  oneMeansOffline?: boolean
}

export function resultMessage(code: number | undefined, opts: ResultOptions = {}): string {
  if (code === 0) return 'Enviado correctamente.'
  if (code === undefined) return 'El servidor devolvió una respuesta inesperada.'
  if (code === 1 && opts.oneMeansOffline) return SERVER_CODES[23]!
  return SERVER_CODES[code] ?? `El servidor rechazó el comando (código ${code}).`
}

export function errorMessage(e: unknown, opts: ResultOptions = {}): string {
  if (e instanceof ApiError) {
    const cms = e.details.cmsResult
    if (typeof cms === 'number') return resultMessage(cms, opts)
    if (e.isNetwork) return e.message
    return e.status === 403 ? 'No tienes permiso para esta acción.' : `${e.message}`
  }
  return 'No se pudo enviar el comando.'
}

/** Convierte la respuesta `{result}` (o el error de la pasarela) en un resultado por equipo. */
export async function toDeviceResult(
  devIdno: string,
  call: () => Promise<{ result?: number } | undefined>,
  okText?: string,
  opts: ResultOptions = {},
): Promise<DeviceResult> {
  try {
    const r = await call()
    const ok = r?.result === 0
    return { devIdno, ok, message: ok && okText ? okText : resultMessage(r?.result, opts) }
  } catch (e) {
    return { devIdno, ok: false, message: errorMessage(e, opts) }
  }
}
