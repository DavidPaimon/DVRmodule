import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useAdaptiveInterval } from '../../../shared/lib/useAdaptiveInterval'
import type { Fleet } from '../types'
import { fetchFleet } from './api'
import { isSessionError } from './errors'
import { useIsPollLeader } from './pollLeader'

export const FLEET_KEY = ['monitoreo', 'fleet'] as const
const REFRESH_MS = 10 * 60_000

export interface UseFleetOptions {
  enabled?: boolean
  /** Recarga la lista cada 10 min (altas/bajas de vehículos). Por defecto sí; solo un componente a la vez la ejecuta. */
  refresh?: boolean
}

/** Lista de la flota: empresa → grupo → vehículo, normalizada. */
export function useFleet({ enabled = true, refresh = true }: UseFleetOptions = {}): UseQueryResult<Fleet> {
  const query = useQuery({ queryKey: FLEET_KEY, queryFn: ({ signal }) => fetchFleet(signal), enabled, staleTime: REFRESH_MS })
  const leader = useIsPollLeader('fleet', enabled && refresh)
  useAdaptiveInterval(() => query.refetch({ cancelRefetch: false }).then((r) => { if (r.error) throw r.error }), {
    intervalMs: REFRESH_MS,
    enabled: leader,
    maxBackoff: 2,
    stopOnError: isSessionError,
  })
  return query
}
