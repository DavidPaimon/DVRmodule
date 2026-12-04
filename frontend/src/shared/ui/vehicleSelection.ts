/** Selección de vehículos: sin `ids` = todos los de `companyId` (o de toda la cuenta). */
export interface VehicleSelection {
  /** Empresa o grupo elegido para acotar. Vacío = toda la cuenta. */
  companyId: string
  ids: number[]
}

export const ALL_VEHICLES: VehicleSelection = { companyId: '', ids: [] }
