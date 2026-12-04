import { ApiError } from '../../../shared/api/ApiError'

/** Códigos `result` del CMS con explicación propia. */
const CMS_RESULTS: Record<number, string> = {
  13: 'Se superó la capacidad permitida por la licencia del servidor.',
  213003: 'Se superó la capacidad permitida por la licencia del servidor.',
  83100: 'Se alcanzó el máximo de vehículos autorizados para esta licencia.',
  83101: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  83102: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  83103: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  83104: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  83105: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  83106: 'Se alcanzó el máximo de vehículos permitidos para la empresa.',
  831001: 'Se alcanzó el máximo de vehículos autorizados para esta licencia.',
}

/** Error con mensaje ya redactado para la persona (validaciones que dependen de consultas). */
export class UserFacingError extends Error {}

export interface FriendlyError {
  /** Qué pasó y qué hacer, en español propio. */
  message: string
  /** Texto original del CMS, solo como detalle. */
  detail?: string
}

export function describeError(e: unknown, extra: Record<number, string> = {}): FriendlyError {
  if (e instanceof UserFacingError) return { message: e.message }
  if (!(e instanceof ApiError)) return { message: 'Ocurrió un error inesperado. Inténtalo de nuevo.' }
  if (e.isNetwork || e.code === 'invalid_response' || e.code === 'csrf_missing') return { message: e.message }
  if (e.status === 401) return { message: 'Tu sesión venció. Vuelve a iniciar sesión.' }
  if (e.status === 403 || e.code === 'action_not_allowed') return { message: 'No tienes permiso para realizar esta acción.' }
  if (e.code === 'cms_error') {
    const result = typeof e.details.cmsResult === 'number' ? e.details.cmsResult : undefined
    const known = result !== undefined ? (extra[result] ?? CMS_RESULTS[result]) : undefined
    return {
      message: known ?? 'El servidor de rastreo no aceptó la operación. Revisa los datos e inténtalo de nuevo.',
      detail: e.message && e.message !== 'Error del CMS.' ? e.message : result !== undefined ? `Código ${result}` : undefined,
    }
  }
  if (e.status >= 500) return { message: 'El servidor no pudo completar la solicitud. Inténtalo de nuevo en unos minutos.' }
  return { message: e.message || 'No se pudo completar la solicitud.' }
}

export function errorText(f: FriendlyError): string {
  return f.detail ? `${f.message} (Detalle del servidor: ${f.detail})` : f.message
}
