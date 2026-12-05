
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
  | 'pairs'
  | 'image'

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
  /** `switch`: el CMS guarda el valor al revés (0 = activado). */
  invert?: boolean
  /** `multi`: conjuntos de identificadores que se marcan de una vez (p. ej. por protocolo). */
  presets?: Array<{ label: string; ids: readonly string[] }>
  /** `pairs`: lista de pares dirección + secreto (buzón + código); el secreto nunca se lee a pantalla. */
  pairs?: { addressKey: string; secretKey: string; addressLabel: string; secretLabel: string; validateAddress?: (a: string) => string | undefined }
  /** `select`: opciones leídas del CMS (p. ej. estaciones de descarga). */
  remote?: { action: string; listKey: string; value: string; label: string; rest?: boolean }
  /** `image`: tipos y tamaño máximo permitidos en el cliente. */
  image?: { accept: string[]; maxBytes: number; uploadAction: string; uploadQuery: Record<string, string> }
  showIf?: (v: Values) => boolean
  validate?: (value: unknown, all: Values) => string | undefined
  /** Para `number`: unidad que se muestra junto a la etiqueta. */
  unit?: string
}

export interface PairRowLike {
  a: string
  p: string
  src: number
}

export type Secrets = Record<string, string | string[]>

export interface SaveDef {
  action: string
  /**
   * Sustituye el armado por defecto del cuerpo (formatos compuestos o anidados del CMS).
   * `secrets` trae el valor vigente de cada secreto (el nuevo si se cambió; si no, el que tiene el CMS
   * leído justo antes de guardar). Solo existe en memoria.
   */
  build?: (values: Values, secrets: Secrets) => Record<string, unknown>
  confirm?: string
  success?: string
  /** Parámetros que el CMS espera en la query de la URL (no en el cuerpo). */
  query?: Record<string, string | number>
}

export interface SectionAction {
  id: string
  label: string
  inputLabel?: string
  confirm: string
  success: string
  run: (input: string, values: Values, secrets: Secrets) => Promise<{ ok: boolean; message?: string }>
}

export interface SectionDef {
  actions?: SectionAction[]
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
  params?: Record<string, string | number | boolean | undefined | null>
  /** Sub-objeto de la respuesta donde están los valores. */
  root?: string
  /** Lecturas adicionales cuyo resultado se mezcla en la respuesta cruda. */
  extra?: () => Promise<Record<string, unknown>>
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
  /** `rest`: las rutas son REST del CMS (`/api/rest/...`) en vez de acciones `.action`. */
  transport?: 'cms' | 'rest'
  /** Lista por POST (varias pantallas REST de CMSV6 consultan con POST). */
  listPost?: boolean
  params?: Record<string, string | number | boolean | undefined | null>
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
  /** Query de la URL al guardar (el CMS usa `?idno=`, `?svrtype=`, `?id=`…). */
  saveQuery?: (row: Record<string, unknown> | null) => Record<string, string | number>
  saveParams?: Record<string, string | number | boolean | undefined | null>
  /** Ruta de borrado; con `deleteInPath` el id va al final de la ruta (`/server/delConfig/<id>`). */
  deleteInPath?: boolean
  deleteAction?: string
  deleteParam?: string
  /** Si es falso no hay botón «Agregar» (solo editar). */
  canAdd?: boolean
  canEdit?: boolean
  /** Verbo del botón de borrado (por defecto «Borrar»). */
  deleteLabel?: string
  deleteWarning?: string
  /** Segundo nivel: abre otra lista a partir de una fila (p. ej. ítems de un diccionario). */
  child?: { label: string; def: (row: Record<string, unknown>) => ListDef }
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
export type CustomKey = 'overview' | 'oneClickIp' | 'logs' | 'dbMaintenance' | 'resources' | 'streaming' | 'storageConfig'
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
