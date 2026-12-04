import { ApiError } from '../../../shared/api/ApiError'

/** Mensaje útil para el usuario; el texto crudo del CMS queda solo como detalle. */
export function friendlyError(e: unknown, fallback = 'No se pudo completar la operación.'): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'device_unavailable': return 'El equipo está fuera de línea o no responde.'
      case 'too_many_streams': return 'Hay demasiados videos abiertos. Cierra alguno y vuelve a intentar.'
      case 'session_expired':
      case 'unauthenticated': return 'Tu sesión venció. Vuelve a iniciar sesión.'
      case 'timeout': return 'El servidor tardó demasiado en responder.'
      case 'network': return 'Sin conexión con el servidor. Revisa tu red.'
      case 'not_found': return 'El archivo ya no existe en el servidor.'
      case 'range_not_satisfiable': return 'El archivo no tiene ese tramo.'
      case 'http_404':
      case 'http_405': return 'Esta función aún no está habilitada en el servidor.'
      default: return e.status === 403 ? 'No tienes permiso para esta acción.' : e.message || fallback
    }
  }
  if (e instanceof Error && e.message) return e.message
  return fallback
}

export function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError'
}

/** Códigos `result` del CMS que no son éxito. */
export function cmsResultMessage(result: number, tip?: string): string {
  switch (result) {
    case 0: return ''
    case 2:
    case 111002: return 'Tu sesión venció. Vuelve a iniciar sesión.'
    case 3: return 'La consulta tardó demasiado. Reduce el rango de fechas.'
    case 6: return 'Formato de fecha no válido.'
    case 7: return 'El rango de fechas no es válido.'
    case 8: return 'Falta un parámetro obligatorio.'
    case 24: return 'No tienes permiso para esta consulta.'
    case 25: return 'El vehículo no existe.'
    default: return tip ? `El servidor rechazó la consulta (${tip}).` : `El servidor rechazó la consulta (código ${result}).`
  }
}
