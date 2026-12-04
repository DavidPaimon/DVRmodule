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
  /** Servicio REST del CMS que la pasarela aún no expone (reporte pendiente). */
  rest?: string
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
