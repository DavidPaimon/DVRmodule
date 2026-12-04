import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { EmptyState } from '../shared/ui'

export function NotFoundPage({ inShell = false }: { inShell?: boolean }) {
  const body = (
    <EmptyState
      icon={<SearchX className="h-8 w-8" />}
      title="Página no encontrada"
      description="La dirección no existe o tu cuenta no tiene acceso a esta función."
      action={
        <Link to="/" className="inline-flex min-h-touch items-center rounded border border-line px-4 text-sm font-medium hover:bg-subtle">
          Ir al inicio
        </Link>
      }
    />
  )
  return inShell ? body : <div className="flex min-h-screen items-center justify-center">{body}</div>
}

export default NotFoundPage
