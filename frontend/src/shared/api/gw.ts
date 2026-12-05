import { request } from './client'
import type { CmsParams } from './cms'

export type GwTarget = 'gateway' | 'user' | 'storage' | 'login'

/**
 * Comando/consulta a los servidores C++ de CMSV6 (`/2/*`, `/3/*`, `/66/*`) por la pasarela REST del BFF:
 * `/api/gw/{target}/{group}/{code}`. Sin body → GET con `params` en query; con body → POST JSON.
 * El host lo resuelve el servidor (getGateStoServer) y el jsession se inyecta allí.
 */
export function gw<T>(target: GwTarget, group: number | string, code: number | string, params?: CmsParams, body?: unknown): Promise<T> {
  const path = `/api/gw/${target}/${group}/${code}`
  return body === undefined
    ? request<T>(path, { method: 'GET', query: params })
    : request<T>(path, { method: 'POST', query: params, body })
}
