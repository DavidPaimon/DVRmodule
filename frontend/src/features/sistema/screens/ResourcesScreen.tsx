import { useQuery } from '@tanstack/react-query'
import { Button, ErrorState, Skeleton } from '../../../shared/ui'
import { cmsRead, errorText } from '../engine/api'
import { ServerScoped } from './ServerScoped'

type Usage = Record<string, unknown>

const num = (v: unknown, d = 2) => (typeof v === 'number' ? v.toFixed(d) : v === undefined || v === null ? '—' : String(v))

function Usage({ serverId }: { serverId: string }) {
  const q = useQuery({
    queryKey: ['sistema', 'recursos', serverId],
    queryFn: async ({ signal }) => (await cmsRead<{ server?: Usage }>('StandardServerAction_loadServerResourceUsage', { serverId }, signal)).server ?? null,
    refetchInterval: 15_000,
    staleTime: 0,
  })
  if (q.isPending) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState title="No pudimos leer los recursos" message={errorText(q.error)} onRetry={() => void q.refetch()} />
  const s = q.data
  if (!s) return <p className="text-sm text-muted">El servidor no devolvió datos de recursos (puede estar sin conexión).</p>
  const groups: Array<[string, Array<[string, string]>]> = [
    ['Proceso del servidor', [['Uso de CPU', `${num(s.svrCpuRate)} %`], ['Memoria usada', num(s.svrRamUsed)], ['Uso de memoria', `${num(s.svrRamRate)} %`], ['Hilos', num(s.svrThreads, 0)], ['Manejadores', num(s.svrHandle, 0)], ['Tiempo en ejecución desde', num(s.svrBootTimeStr)]]],
    ['Sistema', [['Núcleos de CPU', num(s.sysCpuProcessors, 0)], ['Uso de CPU', `${num(s.sysCpuRate)} %`], ['Memoria usada', num(s.sysRamUsed)], ['Memoria total', num(s.sysRamTotal)], ['Uso de memoria', `${num(s.sysRamRate)} %`], ['Memoria en caché', num(s.sysCacheTotal)], ['Manejadores', num(s.sysHandle, 0)], ['Hilos', num(s.sysThreads, 0)], ['Procesos', num(s.sysProcessCnt, 0)], ['Encendido desde', num(s.sysBootTimeStr)]]],
  ]
  return (
    <div className="flex flex-col gap-6">
      {groups.map(([title, rows]) => (
        <section key={title} aria-label={title}>
          <h3 className="mb-1 text-sm font-medium text-muted">{title}</h3>
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line py-2 text-sm">
                <dt className="text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <div>
        <Button variant="secondary" loading={q.isFetching} onClick={() => void q.refetch()}>
          Actualizar ahora
        </Button>
      </div>
    </div>
  )
}

export function ResourcesScreen() {
  return (
    <ServerScoped types={[2, 4, 3, 13, 5, 7, 100]} valueKey="id" extra={[{ value: '1', label: 'Servidor de inicio de sesión' }]}>
      {(id) => <Usage key={id} serverId={id} />}
    </ServerScoped>
  )
}
