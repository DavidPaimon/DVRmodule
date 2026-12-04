import { ApiError } from '../../../shared/api/ApiError'

/** Sesión vencida: el cliente ya redirige al login, así que el sondeo debe callar. */
export const isSessionError = (e: unknown): boolean => e instanceof ApiError && e.status === 401

export function errorMessage(e: unknown, fallback = 'No se pudo cargar la información.'): string {
  return e instanceof Error && e.message ? e.message : fallback
}
