/**
 * API pública del núcleo de Monitoreo. Importa desde aquí (`features/monitoreo`), no de rutas internas.
 * Guía y ejemplos en README.md.
 */
export type {
  AccFilter, Device, DeviceStatus, Fleet, FleetCounters as FleetCountersData, LiveStatus, MonitorVehicle,
  StatusFilter, StatusMap, Team, Vehicle, VehicleFilters, VehicleState,
} from './types'

export { useFleet, FLEET_KEY, type UseFleetOptions } from './data/useFleet'
export { useVehicleStatuses, STATUS_KEY, type UseVehicleStatusesOptions } from './data/useVehicleStatuses'
export { useMonitorVehicles, type UseMonitorVehiclesOptions } from './data/useMonitorVehicles'
export { useMonitorStore } from './data/store'
export { useAddress, reverseGeocode } from './data/geocode'
export { fetchFleet, fetchStatuses, fetchGpsStatuses } from './data/api'
export { normalizeFleet, normalizeStatuses, deriveLive, toMonitorVehicles, displayName, STATE_LABEL, cardinal } from './data/normalize'
export { DEFAULT_FILTERS, filterVehicles, computeCounters, isFiltering, teamWithDescendants } from './data/filters'

export { VehicleTree, type VehicleTreeProps } from './fleet/VehicleTree'
export { VehicleTreeSelect, type VehicleTreeSelectProps } from './fleet/VehicleTreeSelect'
export { VehicleFilterBar, type VehicleFilterBarProps } from './fleet/VehicleFilterBar'
export { FleetCounters } from './fleet/FleetCounters'
export { StateGlyph, StateBadge } from './fleet/StateGlyph'

export { FleetMap, type FleetMapProps, type FleetMapHandle } from './map/FleetMap'
export { availableLayers, MAP_LAYERS, type MapLayerDef } from './map/layers'

export { VehicleDetail, type VehicleDetailProps, type DetailTab } from './detail/VehicleDetail'
export { StatusTable, type StatusTableProps } from './table/StatusTable'
export { STATUS_COLUMNS, toCsv, type StatusColumnDef } from './table/columns'

export {
  registerLocationSlot, useLocationSlots, useLocationContext,
  type LocationSlots, type LocationContextValue, type LocationBottomTab, type LocationDetailTab, type LocationDetailAction, type LocationMapOverlay,
} from './location/slots'
export { default as LocationPage, type LocationPageProps } from './location/LocationPage'
