import type { CmsParams } from '../../../shared/api/cms'

export type Values = Record<string, unknown>

export interface Option {
  value: string
  label: string
  group?: string
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'switch'
  | 'select'
  | 'list'
  | 'secret'
  | 'readonly'
  | 'flags'
  | 'multi'

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  help?: string
  /** Clave en la respuesta del CMS si difiere de `key`. */
  readKey?: string
  /** Clave que se envía al guardar si difiere de `key`. */
  saveKey?: string
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
  /** Para `number`: acepta decimales. */
  decimal?: boolean
  pattern?: RegExp
  patternMessage?: string
  options?: Option[]
  default?: string | number | boolean
  /** Para `list`: separador de la cadena que espera el CMS. */
  sep?: string
  /** Para `flags`: etiquetas por posición (cadena 0/1 posicional). */
  flags?: string[]
  showIf?: (v: Values) => boolean
  validate?: (value: unknown, all: Values) => string | undefined
  /** Para `number`: unidad que se muestra junto a la etiqueta. */
  unit?: string
}

export interface SaveDef {
  action: string
  /** Sustituye el armado por defecto de los parámetros (formatos compuestos del CMS). */
  build?: (values: Values, changedSecrets: Set<string>) => CmsParams
  confirm?: string
  success?: string
}

export interface SectionDef {
  id: string
  title: string
  description?: string
  fields: FieldDef[]
  save?: SaveDef
  /** Sección de solo lectura o acción deshabilitada, con la explicación para el usuario. */
  disabledReason?: string
}

export interface LoadDef {
  action: string
  params?: CmsParams
  /** Sub-objeto de la respuesta donde están los valores. */
  root?: string
  /** Transforma la respuesta cruda (formatos compuestos del CMS). */
  pick?: (raw: Record<string, unknown>) => Record<string, unknown>
}

export interface Column {
  key: string
  header: string
  secret?: boolean
  render?: (row: Record<string, unknown>) => string
}

export interface ListDef {
  action: string
  params?: CmsParams
  /** Clave del arreglo en la respuesta. */
  itemsKey?: string
  idKey: string
  nameKey: string
  noun: string
  columns: Column[]
  filter?: { key: string; label: string }
  form?: FieldDef[]
  addLabel?: string
  /** Acción distinta para altas (el CMS separa `add` de `save`). */
  addAction?: string
  saveAction?: string
  saveParams?: CmsParams
  deleteAction?: string
  deleteParam?: string
  /** Si es falso no hay botón «Agregar» (solo editar). */
  canAdd?: boolean
  canEdit?: boolean
  /** Verbo del botón de borrado (por defecto «Borrar»). */
  deleteLabel?: string
  deleteWarning?: string
  /** Refresco automático en milisegundos (se pausa con la pestaña oculta). */
  pollMs?: number
}

interface ScreenBase {
  id: string
  group: string
  title: string
  description?: string
  keywords?: string[]
}

export interface SettingsScreen extends ScreenBase {
  kind: 'settings'
  load?: LoadDef
  sections: SectionDef[]
}
export interface ListScreenDef extends ScreenBase {
  kind: 'list'
  list: ListDef
}
export type CustomKey = 'overview' | 'oneClickIp' | 'logs' | 'dbMaintenance'
export interface CustomScreen extends ScreenBase {
  kind: 'custom'
  custom: CustomKey
}
/** Pantalla cuyo servicio del CMS no está accesible desde la pasarela actual. */
export interface BlockedScreen extends ScreenBase {
  kind: 'blocked'
  reason: string
}
export type ScreenDef = SettingsScreen | ListScreenDef | CustomScreen | BlockedScreen

export interface ScreenGroup {
  id: string
  title: string
  screens: ScreenDef[]
}
