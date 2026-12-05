import type { ReactNode } from 'react'

export type Row = Record<string, unknown>
export type Values = Record<string, unknown>
export type Mode = 'create' | 'edit' | 'view'

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'select'
  | 'checkbox'
  | 'password'
  | 'email'
  | 'phone'
  | 'url'
  | 'company'
  | 'custom'

export interface Option {
  value: string
  label: string
}

/** Fuente dinámica de opciones, resuelta por el motor con una sola petición cacheada. */
export type OptionsSource = 'companies' | 'roles' | 'regions' | 'departments'

export interface Field {
  /** Ruta con puntos dentro del registro (`company.id`). */
  name: string
  label: string
  type: FieldType
  /** `true`: siempre; `'create'`: solo al crear. */
  required?: boolean | 'create'
  maxLength?: number
  min?: number
  max?: number
  integer?: boolean
  pattern?: RegExp
  patternMessage?: string
  noSpaces?: boolean
  options?: Option[]
  source?: OptionsSource
  hint?: string
  /** Encabezado de grupo dentro del formulario. */
  section?: string
  /** Ocupa las dos columnas en PC. */
  wide?: boolean
  /** Se muestra plegado bajo «Más opciones». */
  advanced?: boolean
  /** Solo editable al crear. */
  createOnly?: boolean
  /** Nombres alternativos del campo en el registro que devuelve el CMS. */
  read?: string[]
  /** Solo se muestra en este modo (por defecto, ambos). */
  only?: 'create' | 'edit'
  default?: unknown
  /** La fecha se envía como texto `AAAA-MM-DD` en lugar de la fecha ISO que usa el cliente original. */
  dateRaw?: boolean
  /** Valor numérico en el registro aunque el control entregue texto. */
  asNumber?: boolean
  validate?: (value: unknown, values: Values, mode: Mode) => string | undefined
  /** Control propio (árbol de permisos, listas de selección múltiple). */
  render?: (ctx: CustomFieldProps) => ReactNode
}

export interface CustomFieldProps {
  field: Field
  value: unknown
  values: Values
  mode: Mode
  disabled: boolean
  error?: string
  onChange: (value: unknown) => void
}

export interface Column {
  key: string
  header: string
  /** Ruta con puntos en el registro; si falta `render`, se muestra tal cual. */
  path?: string
  render?: (row: Row) => ReactNode
  primary?: boolean
  /** Solo en pantallas amplias (se oculta en tarjetas móviles). */
  wideOnly?: boolean
}

export interface FilterSpec {
  /** Parámetro que recibe el CMS. */
  param: string
  label: string
  type: 'select' | 'text' | 'date'
  options?: Option[]
  default?: string
  /** Opciones dinámicas (departamentos); se muestran con «Todos» al inicio. */
  source?: OptionsSource
  /** Traduce el valor elegido a los parámetros reales del CMS (p. ej. `empresa-depto` → dos parámetros). */
  map?: (value: string) => Record<string, string>
  /** `date`: el CMS espera `AAAA-MM-DD hh:mm:ss`; fin de día = 23:59:59. */
  endOfDay?: boolean
}

/** Privilegios del usuario para decisiones de interfaz (el CMS sigue siendo la autoridad). */
export interface AccessCtx {
  has: (privilege: number) => boolean
  admin: boolean
}

export interface ActionContext {
  can: (privileges?: number[]) => boolean
  refresh: () => void
}

export interface ActionSpec {
  id: string
  label: string
  /** Texto de éxito; recibe el nombre del objeto. */
  success: (name: string, count: number) => string
  /** Privilegios (cualquiera basta). */
  privileges?: number[]
  /** Solo cuentas administradoras o maestras. */
  adminOnly?: boolean
  visible?: (row: Row) => boolean
  /** Oculta la acción para ciertos perfiles (solo comodidad de interfaz, no es seguridad). */
  hideFor?: (ctx: AccessCtx) => boolean
  /** Si existe, pide confirmación nombrando el objeto. */
  confirm?: (name: string, count: number) => { title: string; body: string; label: string }
  danger?: boolean
  /** Formulario previo (p. ej. nueva contraseña). */
  fields?: Field[]
  run: (rows: Row[], values: Values) => Promise<void>
}

export interface EntityConfig {
  id: string
  /** Nombre de la hoja del menú de CMSV6. */
  menuName: string
  title: string
  description?: string
  singular: string
  /** Género gramatical para los mensajes: «el vehículo» / «la empresa». */
  gender: 'm' | 'f'
  privileges?: { create?: number[]; edit?: number[]; remove?: number[] }
  rowId: (row: Row) => string | number
  rowLabel: (row: Row) => string
  list: {
    action: string
    /** Los endpoints REST nuevos (no `.action`) van por `rest`. */
    rest?: boolean
    query?: Record<string, string>
    rp?: number
    /** Recarga automática en milisegundos (se pausa con la pestaña oculta). */
    refreshMs?: number
    searchParam?: string
    searchPlaceholder?: string
    filters?: FilterSpec[]
  }
  columns: Column[]
  fields: Field[]
  find?: {
    action: string
    rest?: boolean
    idParam: string
    /** Por omisión GET; el CMS consulta algunos REST por POST de formulario. */
    method?: 'GET' | 'POST'
    query?: Record<string, string>
    /** Parámetros adicionales tomados de la fila: nombre del parámetro → campo de la fila. */
    rowParams?: Record<string, string>
    /** Extrae el registro de la respuesta (por omisión, el único objeto no auxiliar). */
    pick?: (resp: Row) => Row
  }
  /** Traduce el registro del CMS a los valores del formulario (por omisión, se leen los `name`). */
  toValues?: (record: Row) => Values
  save?: {
    action: string
    /** Acción distinta para editar (si el CMS separa alta y edición). */
    updateAction?: string
    rest?: boolean
    /** `json`: campo `json=` en un formulario (clásico del CMS); `body`: JSON crudo. */
    encoding: 'json-field' | 'body' | 'form'
    query?: (values: Values, original: Row | null, mode: Mode) => Record<string, string> | Promise<Record<string, string>>
    /** Construye lo que se envía; por omisión, el original con solo los campos cambiados. */
    build?: (values: Values, original: Row | null, mode: Mode, initial: Values | null) => unknown | Promise<unknown>
  }
  remove?: {
    action: string
    rest?: boolean
    idParam: string
    method?: 'GET' | 'POST'
    extra?: Record<string, string>
    batch?: { action: string; idsParam: string; extra?: Record<string, string> }
    /** Razón por la que la fila no se puede borrar (se muestra deshabilitada). */
    blockedReason?: (row: Row) => string | undefined
  }
  /** Comprobación entre campos; devuelve errores por nombre de campo. */
  check?: (values: Values, mode: Mode) => Partial<Record<string, string>>
  rowActions?: ActionSpec[]
  bulkActions?: ActionSpec[]
  /** Vista de detalle propia (historial, datos completos); se muestra como botón «label» por fila. */
  detail?: { label: string; render: (row: Row, close: () => void) => ReactNode }
  hideCreateFor?: (ctx: AccessCtx) => boolean
  hideRemoveFor?: (ctx: AccessCtx) => boolean
  /** Si existe, la pantalla no puede operar todavía (p. ej. falta una ruta de la pasarela) y lo explica. */
  unavailable?: string
  /** Aviso añadido al texto de confirmación al borrar. */
  removeNote?: string
  /** Pista que se muestra en el diálogo cuando el formulario es inferido. */
  notes?: string
  /** Sin edición (solo alta, vista y borrado). */
  noEdit?: boolean
  /** Sin alta/edición/borrado (solo consulta). */
  readOnly?: boolean
  /** No permite altas (p. ej. exige subir archivos). */
  noCreate?: boolean
  /** Mensajes por código `cmsResult` propios de la pantalla. */
  errorMessages?: Record<number, string>
  formSize?: 'md' | 'lg' | 'xl'
  emptyHint?: string
}
