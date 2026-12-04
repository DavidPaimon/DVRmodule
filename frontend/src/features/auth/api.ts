import { request } from '../../shared/api/client'
import type { LoginResponse, Me } from '../../shared/api/types'

export function login(account: string, password: string, signal?: AbortSignal): Promise<LoginResponse> {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: { account, password },
    skipCsrf: true,
    ignore401: true,
    signal,
  })
}

export function logout(): Promise<void> {
  return request<void>('/api/auth/logout', { method: 'POST', ignore401: true })
}

export async function fetchMe(signal?: AbortSignal): Promise<Me> {
  const raw = await request<Partial<Me>>('/api/auth/me', { ignore401: true, signal })
  return {
    account: raw.account ?? '',
    privileges: Array.isArray(raw.privileges) ? raw.privileges : [],
    menu: Array.isArray(raw.menu) ? raw.menu : [],
    flags: raw.flags && typeof raw.flags === 'object' ? raw.flags : {},
    serverVersion: raw.serverVersion ?? '',
  }
}
