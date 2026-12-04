import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdaptiveInterval } from '../../../shared/lib/useAdaptiveInterval'
import type { StatusMap } from '../types'
import { fetchGpsStatuses, fetchStatuses } from './api'
import { isSessionError } from './errors'
import { mergeStatus } from './normalize'
import { useIsPollLeader } from './pollLeader'

export const STATUS_KEY = ['monitoreo', 'statuses'] as const

export interface UseVehicleStatusesOptions {
  enabled?: boolean
  /** Periodo de `statusEx` en segundos (CMSV6: 10 en la pantalla de mapa). Se limita a 5–120. */
  intervalSec?: number
  /** Periodo de `refreshGpsStatus` en segundos (CMSV6: 60). 0 lo desactiva. */
  gpsIntervalSec?: number
  /** false = solo leer la caché, sin sondear. */
  poll?: boolean
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Estado en vivo de los dispositivos, indexado por devIdno.
 * Sondeo adaptativo: se pausa con la pestaña oculta, retrocede ante fallos y se detiene si la sesión vence.
 */
export function useVehicleStatuses({ enabled = true, intervalSec = 10, gpsIntervalSec = 60, poll = true }: UseVehicleStatusesOptions = {}) {
  const qc = useQueryClient()
  const query = useQuery<StatusMap>({
    queryKey: STATUS_KEY,
    enabled,
    staleTime: 5_000,
    queryFn: async ({ signal }) => mergeStatus(qc.getQueryData<StatusMap>(STATUS_KEY), await fetchStatuses('*', signal)),
  })
  const leader = useIsPollLeader('statuses', enabled && poll)

  useAdaptiveInterval(() => query.refetch({ cancelRefetch: false }).then((r) => { if (r.error) throw r.error }), {
    intervalMs: clamp(intervalSec, 5, 120) * 1000,
    enabled: leader,
    stopOnError: isSessionError,
  })

  const gps = useCallback(
    async (devIdnos: string[] | '*' = '*') => {
      const next = await fetchGpsStatuses(devIdnos)
      qc.setQueryData<StatusMap>(STATUS_KEY, (prev) => mergeStatus(prev, next, true))
    },
    [qc],
  )
  useAdaptiveInterval(() => gps('*'), { intervalMs: gpsIntervalSec * 1000, enabled: leader && gpsIntervalSec > 0, stopOnError: isSessionError })

  return {
    statuses: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    /** ms epoch del último dato recibido (0 si nunca). */
    updatedAt: query.dataUpdatedAt,
    refresh: () => query.refetch(),
    /** Refresco inmediato de la posición de dispositivos concretos (p. ej. al seleccionar un vehículo). */
    refreshGps: gps,
  }
}
