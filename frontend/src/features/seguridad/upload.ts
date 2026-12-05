import { ApiError } from '../../shared/api/ApiError'
import { readCsrfToken } from '../../shared/api/client'

export interface UploadedFile {
  /** Nombre original. */
  name: string
  /** Ruta del servidor (`filePath`). */
  filePath: string
  /** Nombre en el servidor (`fileName` o `name` según la acción). */
  serverName: string
}

export interface UploadRule {
  /** Extensiones permitidas, en minúsculas y sin punto. */
  extensions: string[]
  /** Tamaño máximo por archivo en KB. */
  maxKb: number
  maxFiles: number
}

/** Reglas reales de cada formulario del CMS (ver ttx-upload / alarmHandleNew / ticketHandleTip). */
export const APPEAL_FILES: UploadRule = { extensions: ['mp4', 'jpg', 'jpeg', 'png', 'doc', 'docx'], maxKb: 500 * 1024, maxFiles: 3 }
export const TICKET_IMAGES: UploadRule = { extensions: ['gif', 'jpg', 'jpeg', 'bmp', 'png'], maxKb: 10 * 1024, maxFiles: 6 }
export const HANDLE_FILE: UploadRule = { extensions: ['jpg', 'jpeg', 'png', 'txt', 'doc', 'docx', 'pdf'], maxKb: 10000, maxFiles: 1 }

/** Mensaje de error si el archivo no cumple la regla, o undefined. */
export function checkFile(file: { name: string; size: number }, rule: UploadRule): string | undefined {
  const ext = file.name.toLowerCase().split('.').pop() ?? ''
  if (!rule.extensions.includes(ext)) return `«${file.name}»: tipo no permitido. Usa ${rule.extensions.join(', ')}.`
  if (file.size === 0) return `«${file.name}» está vacío.`
  if (file.size / 1024 > rule.maxKb) return `«${file.name}» supera el máximo de ${Math.round(rule.maxKb / 1024)} MB.`
  return undefined
}

/**
 * Subida multipart a una acción del CMS por `/api/cms/{acción}` (`fetch` + CSRF: el cliente JSON no admite `FormData`).
 * La pasarela debe aceptar multipart para estas acciones (ver docs/acciones-rest-pendientes.md).
 */
export async function uploadFile(
  action: string,
  field: string,
  file: File,
  query: Record<string, string> = {},
  extra: Record<string, string> = {},
): Promise<Record<string, unknown>> {
  const form = new FormData()
  for (const [k, v] of Object.entries(extra)) form.append(k, v)
  form.append(field, file, file.name)
  const csrf = readCsrfToken()
  const qs = new URLSearchParams(query).toString()
  let res: Response
  try {
    res = await fetch(`/api/cms/${action}${qs ? `?${qs}` : ''}`, { method: 'POST', body: form, credentials: 'include', headers: csrf ? { 'X-CSRF-Token': csrf } : {} })
  } catch {
    throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new ApiError(res.status, typeof data.code === 'string' ? data.code : `http_${res.status}`, typeof data.message === 'string' ? data.message : 'No se pudo subir el archivo.')
  if (typeof data.result === 'number' && data.result !== 0) {
    throw new ApiError(200, 'cms_error', typeof data.msg === 'string' && data.msg ? data.msg : 'El servidor rechazó el archivo.', { result: data.result })
  }
  return data
}
