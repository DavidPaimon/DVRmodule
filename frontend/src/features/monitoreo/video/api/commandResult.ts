import { ApiError } from '../../../../shared/api/ApiError'

/** Resultado de un comando por equipo (se muestra en el diálogo de confirmación). */
export interface DeviceResult {
  devIdno: string
  ok: boolean
  message: string
}

/** Códigos `result` de los servidores C++ más frecuentes (análisis 14, 1.3 y 7.2). */
export function resultMessage(code: number | undefined): string {
  if (code === 0) return 'Enviado correctamente.'
  if (code === 1) return 'El equipo está fuera de línea.'
  if (code === 45) return 'El equipo no admite esta función.'
  if (code === undefined) return 'El servidor devolvió una respuesta inesperada.'
  return `El servidor rechazó el comando (código ${code}).`
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const cms = e.details.cmsResult
    if (typeof cms === 'number') return resultMessage(cms)
    if (e.isNetwork) return e.message
    return e.status === 403 ? 'No tienes permiso para esta acción.' : `${e.message}`
  }
  return 'No se pudo enviar el comando.'
}

/** Convierte la respuesta `{result}` (o el error de la pasarela) en un resultado por equipo. */
export async function toDeviceResult(devIdno: string, call: () => Promise<{ result?: number } | undefined>, okText?: string): Promise<DeviceResult> {
  try {
    const r = await call()
    const ok = r?.result === 0
    return { devIdno, ok, message: ok && okText ? okText : resultMessage(r?.result) }
  } catch (e) {
    return { devIdno, ok: false, message: errorMessage(e) }
  }
}
