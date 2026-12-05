import { ApiError } from '../../../shared/api/ApiError'

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 403) return 'No tienes permiso para realizar esta acción.'
    if (e.code === 'cms_error') return `El servidor rechazó la operación. ${e.message}`
    return e.message
  }
  if (e instanceof Error && e.message) return e.message
  return 'No se pudo completar la operación. Inténtalo de nuevo.'
}
