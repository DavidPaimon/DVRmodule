import type { ReactNode } from 'react'
import type { CmsParams } from '../../../shared/api/cms'
import type { Row } from '../api'
import type { RangePreset } from '../../../shared/lib/datetime'

export type ActionId = 'handle' | 'evidence' | 'appeal' | 'audit' | 'editAppeal' | 'ticket' | 'ticketHandle' | 'ticketEdit' | 'identResult' | 'requestAttachment' | 'report'

export type FilterDef =
  | { kind: 'dates'; preset?: RangePreset }
  | { kind: 'text'; key: string; label: string; placeholder?: string; hint?: string; emptyValue?: string }
  | { kind: 'select'; key: string; label: string; options: Array<{ value: string; label: string }> }
  | { kind: 'alarmGroup'; label?: string; param?: string }

export interface ColumnDef {
  key: string
  header: string
  render: (row: Row) => ReactNode
  primary?: boolean
  /** En tarjetas móviles solo se muestran las columnas «prioritarias»; el resto queda en el detalle. */
  priority?: boolean
}

export interface ListConfig {
  id: string
  title: string
  description?: string
  action: string
  fixedParams?: Record<string, string | number>
  filters: FilterDef[]
  columns: ColumnDef[]
  rowKey: (row: Row) => string
  rowActions?: ActionId[]
  batch?: Array<'handle' | 'ticket' | 'report'>
  detail?: (row: Row) => ReactNode
  /** Ajusta los parámetros ya armados a los nombres que usa esta consulta del CMS. */
  mapParams?: (params: CmsParams) => CmsParams
  /** Contenido sobre la tabla calculado con las filas de la página (gráficas de resumen). */
  summary?: (rows: Row[]) => ReactNode
  pageSize?: number
  emptyTitle?: string
  emptyDescription?: string
  /** Nombre del objeto de la fila para títulos de detalle. */
  rowTitle?: (row: Row) => string
}
