export interface ParamField {
  id: string
  label: string
  /** Clave de `vehi_data`: `129` o compuesta `P117.P1`. */
  key: string
  /** `multi` = varias casillas que forman una máscara de bits (la primera casilla es el bit 0). */
  kind: 'input' | 'select' | 'textarea' | 'multi'
  maxLength?: number
  min?: number
  max?: number
  hint?: string
  options?: Array<{ label: string; value: number }>
  /** Select con opción «Personalizar…»: un número propio dentro de este rango (p. ej. 100-127). */
  custom?: { min: number; max: number }
  /** Etiquetas de las casillas de un campo `multi`. */
  bits?: string[]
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
