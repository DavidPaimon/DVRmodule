export type SelectKind = 'vehicle' | 'company' | 'driver' | 'user' | 'device'
export type DateMode = 'date' | 'datetime' | 'month' | 'none'

export interface ReportColumn {
  key: string
  label: string
}

/** Una vista de un reporte (p. ej. por vehículo o por conductor/empresa). */
export interface ReportView {
  id: string
  label: string
  endpoint: string | null
  extra: Record<string, string>
  export: string | null
  columns: ReportColumn[]
  select: SelectKind
  /** Nombre del campo del JSON `json` que lleva la selección. */
  selectKey: string
  dates: DateMode
  maxDays: number | null
  chart: boolean
  pager: boolean
  /** Ruta REST del CMS (sin barra inicial) por `/api/rest/{ruta}`; solo se usa si no hay `restBlocked`. */
  rest?: string
  /** Motivo por el que la vista REST aún no se consulta (parámetros o ruta sin verificar). */
  restBlocked?: string
}

export interface ReportDef {
  name: string
  label: string
  root: string
  group: string[]
  china: boolean
  privi: number | null
  page: string
  kind: 'report' | 'pending'
  views: ReportView[]
  special?: string
}
