import { useMemo } from 'react'
import type { MonitorVehicle, Team } from '../types'
import { toMonitorVehicles } from './normalize'
import { useFleet, type UseFleetOptions } from './useFleet'
import { useVehicleStatuses, type UseVehicleStatusesOptions } from './useVehicleStatuses'

export interface UseMonitorVehiclesOptions extends UseVehicleStatusesOptions {
  fleet?: UseFleetOptions
}

const NO_TEAMS: Team[] = []

/** Flota + estado en vivo fusionados: lo que casi toda pantalla de Monitoreo necesita. */
export function useMonitorVehicles(options: UseMonitorVehiclesOptions = {}) {
  const { fleet: fleetOptions, ...statusOptions } = options
  const fleetQ = useFleet(fleetOptions)
  const st = useVehicleStatuses({ ...statusOptions, enabled: statusOptions.enabled !== false && !!fleetQ.data })
  // `updatedAt` fuerza el recálculo de "hace cuánto" aunque los estados no cambien.
  const vehicles = useMemo<MonitorVehicle[]>(() => toMonitorVehicles(fleetQ.data, st.statuses), [fleetQ.data, st.statuses])
  return {
    vehicles,
    teams: fleetQ.data?.teams ?? NO_TEAMS,
    /** Carga inicial de la lista de flota. */
    isLoading: fleetQ.isLoading,
    /** Error al cargar la flota (sin lista no hay nada que mostrar). */
    isError: fleetQ.isError,
    error: fleetQ.error,
    refetchFleet: () => fleetQ.refetch(),
    /** Error al refrescar estados (los datos anteriores se conservan). */
    statusError: st.isError ? st.error : null,
    statusUpdatedAt: st.updatedAt,
    statusLoading: st.isLoading,
    refreshGps: st.refreshGps,
  }
}
