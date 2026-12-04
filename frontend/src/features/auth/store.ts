import { create } from 'zustand'
import { ApiError } from '../../shared/api/ApiError'
import { setUnauthorizedHandler } from '../../shared/api/client'
import { queryClient } from '../../shared/api/queryClient'
import type { Me } from '../../shared/api/types'
import { fetchMe, logout as apiLogout } from './api'

type Status = 'idle' | 'loading' | 'authenticated' | 'anonymous' | 'error'

interface AuthState {
  status: Status
  me: Me | null
  sessionExpired: boolean
  error: string | null
  bootstrap: () => Promise<void>
  signedIn: (me: Me) => void
  signOut: () => Promise<void>
}

export const useAuth = create<AuthState>((set, get) => ({
  status: 'idle',
  me: null,
  sessionExpired: false,
  error: null,

  bootstrap: async () => {
    if (get().status === 'loading') return
    set({ status: 'loading', error: null })
    try {
      const me = await fetchMe()
      if (!me.account) throw new ApiError(200, 'invalid_response', 'El servidor devolvió una respuesta no válida.')
      set({ status: 'authenticated', me })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) set({ status: 'anonymous', me: null })
      else set({ status: 'error', error: e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.' })
    }
  },

  signedIn: (me) => set({ status: 'authenticated', me, sessionExpired: false, error: null }),

  signOut: async () => {
    try {
      await apiLogout()
    } catch {
      // El cierre local debe ocurrir aunque el servidor no responda.
    }
    queryClient.clear()
    set({ status: 'anonymous', me: null, sessionExpired: false })
  },
}))

setUnauthorizedHandler(() => {
  if (useAuth.getState().status !== 'authenticated') return
  queryClient.clear()
  useAuth.setState({ status: 'anonymous', me: null, sessionExpired: true })
})
