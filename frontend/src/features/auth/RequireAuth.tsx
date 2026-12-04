import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorState } from '../../shared/ui'
import { FullScreenSpinner } from './FullScreenSpinner'
import { useSessionBootstrap } from './useSessionBootstrap'
import { loginUrl } from './nextPath'
import { useAuth } from './store'

export function RequireAuth() {
  useSessionBootstrap()
  const status = useAuth((s) => s.status)
  const error = useAuth((s) => s.error)
  const bootstrap = useAuth((s) => s.bootstrap)
  const location = useLocation()

  if (status === 'idle' || status === 'loading') return <FullScreenSpinner label="Conectando con el servidor…" />
  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ErrorState title="No pudimos conectar" message={error ?? 'Inténtalo de nuevo.'} onRetry={() => void bootstrap()} />
      </div>
    )
  }
  if (status === 'anonymous') return <Navigate to={loginUrl(location.pathname + location.search)} replace />
  return <Outlet />
}
