import { request } from '../../shared/api/client'
import type { CmsParams } from '../../shared/api/cms'
import { useQuery } from '@tanstack/react-query'

/** El CMS lee los parámetros de estas acciones en la query aunque el método sea POST. */
export function cmsPost<T>(action: string, query?: CmsParams, signal?: AbortSignal): Promise<T> {
  if (!/^[A-Za-z]+Action_[A-Za-z0-9_]+$/.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  return request<T>(`/api/cms/${action}`, { method: 'POST', query, signal })
}

export interface CommUser {
  id?: number | string
  act?: string
  nm?: string
}
interface CommData {
  user?: CommUser | null
}

/** Datos del usuario actual (id numérico y nombre) desde `loadIndexCommData`. Forma inferida: tolerante a nulos. */
export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: ['cuenta', 'comm'],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async ({ signal }) => {
      const d = await cmsPost<CommData>('StandardLoginAction_loadIndexCommData', { notFilterHtml: 1, vType: 'V7' }, signal)
      return d?.user ?? {}
    },
  })
}
