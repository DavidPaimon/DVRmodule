import type { MainCategory } from './types'

export interface ColumnDef {
  id: string
  label: string
  width: number
  /** Solo en esta categoría. */
  only?: MainCategory
}

export const COLUMNS: ColumnDef[] = [
  { id: 'company', label: 'Empresa', width: 140 },
  { id: 'plate', label: 'Placa', width: 100 },
  { id: 'total', label: 'Atendidas / total', width: 130 },
  { id: 'type', label: 'Última alarma', width: 190 },
  { id: 'desc', label: 'Información', width: 220 },
  { id: 'start', label: 'Inicio', width: 140 },
  { id: 'end', label: 'Fin', width: 140 },
  { id: 'speed', label: 'Límite / velocidad (km/h)', width: 150, only: 'speed' },
  { id: 'driver', label: 'Conductor', width: 130 },
  { id: 'beginPos', label: 'Posición inicial', width: 200 },
  { id: 'endPos', label: 'Posición final', width: 200 },
]

