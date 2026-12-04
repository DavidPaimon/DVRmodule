import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ChevronRight, XCircle } from 'lucide-react'
import { ErrorState, Skeleton } from '../../../shared/ui'
import { cmsRead, errorText } from '../engine/api'

interface AllServer {
  loginServerStatus?: boolean
  enableStorage?: boolean
  enableAutoDown?: boolean
  [k: string]: unknown
}

const n = (v: unknown) => Number(v ?? 0)

export function OverviewScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const q = useQuery({ queryKey: ['sistema', 'resumen'], queryFn: ({ signal }) => cmsRead<AllServer>('StandardServerAction_allserver', undefined, signal), refetchInterval: 30_000 })
  if (q.isPending)
    return (
      <div role="status" aria-label="Cargando resumen" className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    )
  if (q.isError) return <ErrorState title="No pudimos leer el estado de los servidores" message={errorText(q.error)} onRetry={() => void q.refetch()} />
  const d = q.data
  const cards: Array<{ id: string; title: string; total: number; online: number }> = [
    { id: 'gateway', title: 'Gateway', total: n(d.serverGatewayCount), online: n(d.serverGatewayOnline) },
    { id: 'usuarios', title: 'Usuarios', total: n(d.serverUserCount), online: n(d.serverUserOnline) },
    { id: 'media', title: 'Medios', total: n(d.serverMediaCount), online: n(d.serverMediaOnline) },
    { id: 'datos', title: 'Datos', total: n(d.serverDataCount), online: n(d.serverDataOnline) },
    ...(d.enableStorage ? [{ id: 'almacenamiento', title: 'Almacenamiento', total: n(d.serverStorageCount), online: n(d.serverStorageOnline) }] : []),
    ...(d.enableAutoDown ? [{ id: 'descarga', title: 'Descarga', total: n(d.serverDownloadCount), online: n(d.serverDownloadOnline) }] : []),
  ]
  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => onOpen('login')} className="flex min-h-touch items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:bg-subtle">
        <span className="flex items-center gap-2">
          {d.loginServerStatus ? <CheckCircle2 aria-hidden className="h-5 w-5 text-success" /> : <XCircle aria-hidden className="h-5 w-5 text-danger" />}
          <span className="font-medium">Servidor de inicio de sesión</span>
          <span className="text-sm text-muted">{d.loginServerStatus ? 'En línea' : 'Sin conexión'}</span>
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 text-muted" />
      </button>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex min-h-touch w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:bg-subtle">
              <span>
                <span className="block font-medium">{c.title}</span>
                <span className="text-sm text-muted">
                  {c.online} en línea de {c.total}
                </span>
              </span>
              {c.total > c.online ? <XCircle aria-label="Hay servidores sin conexión" className="h-5 w-5 text-warning" /> : <CheckCircle2 aria-label="Todos en línea" className="h-5 w-5 text-success" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
