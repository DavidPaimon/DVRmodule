import { useEffect } from 'react'
import { useAuth } from './store'

/** Arranca la sesión con /me una sola vez y resuelve su estado. */
export function useSessionBootstrap(): void {
  const status = useAuth((s) => s.status)
  const bootstrap = useAuth((s) => s.bootstrap)
  useEffect(() => {
    if (status === 'idle') void bootstrap()
  }, [status, bootstrap])
}
