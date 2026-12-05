import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ErrorState, Select, Skeleton } from '../../../shared/ui'
import { cmsRead, errorText, extractRows } from '../engine/api'

interface ServerOption {
  value: string
  label: string
}

const SERVER_TYPES: Record<number, string> = { 2: 'Gateway', 4: 'Usuarios', 3: 'Medios', 13: 'Datos', 5: 'Almacenamiento', 7: 'Descarga', 100: 'Análisis' }

/** Servidores de los tipos pedidos, para elegir sobre cuál operar. */
function useServerOptions(types: number[], valueKey: 'id' | 'idno') {
  return useQuery({
    queryKey: ['sistema', 'servidores', types.join(','), valueKey],
    queryFn: async ({ signal }): Promise<ServerOption[]> => {
      const lists = await Promise.all(types.map(async (t) => ({ t, rows: extractRows(await cmsRead<unknown>('StandardServerAction_standardServerList', { svrtype: t, page: 1, rp: 200 }, signal)) })))
      return lists.flatMap(({ t, rows }) => rows.map((r) => ({ value: String(r[valueKey] ?? ''), label: `${String(r.name ?? r.idno ?? '')} (${SERVER_TYPES[t] ?? t})` })))
    },
    staleTime: 30_000,
  })
}

export function ServerScoped({ types, valueKey, extra = [], children }: { types: number[]; valueKey: 'id' | 'idno'; extra?: ServerOption[]; children: (server: string) => ReactNode }) {
  const q = useServerOptions(types, valueKey)
  const [server, setServer] = useState('')
  if (q.isPending) return <Skeleton className="h-11 w-full" />
  if (q.isError) return <ErrorState title="No pudimos leer los servidores" message={errorText(q.error)} onRetry={() => void q.refetch()} />
  const options = [...extra, ...q.data]
  return (
    <div className="flex flex-col gap-4">
      <Select label="Servidor" value={server} onChange={(e) => setServer(e.target.value)} options={[{ value: '', label: options.length ? 'Elige un servidor' : 'No hay servidores' }, ...options]} className="max-w-md" />
      {server && children(server)}
    </div>
  )
}
