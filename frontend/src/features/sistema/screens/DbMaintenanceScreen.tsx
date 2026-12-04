import { useQuery } from '@tanstack/react-query'
import { Info, Loader2, CheckCircle2 } from 'lucide-react'
import { Button, ErrorState, Skeleton } from '../../../shared/ui'
import { cmsRead, errorText } from '../engine/api'

const BLOCKS: Array<{ key: 'index' | 'move' | 'adas' | 'def'; title: string; detail: string }> = [
  { key: 'index', title: 'Índice de la tabla de alarmas', detail: 'Mejora las consultas de alarmas (CMS 7.13 o posterior).' },
  { key: 'move', title: 'Migración de datos de medios antiguos', detail: 'Traslada medios del formato anterior.' },
  { key: 'adas', title: 'Migración de alarmas ADAS antiguas', detail: 'Convierte alarmas ADAS del formato anterior.' },
  { key: 'def', title: 'Migración de alarmas personalizadas e identidad del conductor', detail: 'Disponible desde el CMS 7.33.' },
]

export function DbMaintenanceScreen() {
  const q = useQuery({
    queryKey: ['sistema', 'bd-estado'],
    queryFn: ({ signal }) => cmsRead<{ status?: Record<string, number | string> }>('StandardServerAction_getCreatIndexStatus', undefined, signal),
    refetchInterval: 5000,
    staleTime: 0,
  })
  if (q.isPending) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState title="No pudimos leer el estado" message={errorText(q.error)} onRetry={() => void q.refetch()} />
  const status = q.data.status ?? {}
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-2 rounded border border-line bg-subtle px-3 py-2 text-sm">
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Aquí solo se consulta el estado. Crear índices y migrar datos modifica la base de datos del CMS y puede tardar horas, por eso esas acciones están deshabilitadas en esta versión. Se hacen desde la consola del CMS en horario de baja carga.</span>
      </p>
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
        {BLOCKS.map((b) => {
          const running = String(status[b.key]) === '1'
          return (
            <li key={b.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium">{b.title}</p>
                <p className="text-sm text-muted">{b.detail}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm" aria-live="polite">
                  {running ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <CheckCircle2 aria-hidden className="h-4 w-4 text-success" />}
                  {running ? 'En ejecución en el servidor' : 'Sin tarea en ejecución'}
                </p>
              </div>
              <Button variant="secondary" disabled title="Deshabilitado: modifica la base de datos del CMS" aria-label={`Ejecutar: ${b.title} (deshabilitado)`}>
                Ejecutar
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
