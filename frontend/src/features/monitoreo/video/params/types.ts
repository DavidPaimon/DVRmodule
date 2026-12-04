export interface ParamField {
  id: string
  label: string
  /** Clave de `vehi_data`: `129` o compuesta `P117.P1`. */
  key: string
  kind: 'input' | 'select' | 'textarea'
  maxLength?: number
  min?: number
  max?: number
  hint?: string
  options?: Array<{ label: string; value: number }>
}
export interface ParamGroup {
  id: string
  title: string
  fields: ParamField[]
}
export interface ParamTab {
  index: number
  title: string
  groups: ParamGroup[]
}
