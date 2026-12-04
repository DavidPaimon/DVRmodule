import { request, type RequestOptions } from './client'

const ACTION_RE = /^[A-Za-z]+Action_[A-Za-z0-9_]+$/

export type CmsParams = Record<string, string | number | boolean | undefined | null>

/** Llama a la pasarela `/api/cms/{action}`. GET por defecto; con `body` usa POST. */
export function cms<T>(
  action: string,
  params?: CmsParams,
  opts: Omit<RequestOptions, 'query'> & { post?: boolean } = {},
): Promise<T> {
  if (!ACTION_RE.test(action)) throw new Error(`Acción CMS no válida: ${action}`)
  const { post, ...rest } = opts
  const usePost = post || rest.body !== undefined
  return request<T>(`/api/cms/${action}`, {
    ...rest,
    method: usePost ? 'POST' : 'GET',
    ...(usePost ? { body: rest.body ?? params } : { query: params }),
  })
}
