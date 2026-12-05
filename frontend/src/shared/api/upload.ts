import { ApiError } from './ApiError'
import { readCsrfToken } from './client'

/** Sube un archivo a una acción del CMS por la pasarela (multipart). El token CSRF va en cabecera. */
export async function cmsUpload(action: string, query: Record<string, string>, file: File, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const qs = new URLSearchParams(query).toString()
  const body = new FormData()
  body.append('upload', file)
  const headers: Record<string, string> = { Accept: 'application/json' }
  const csrf = readCsrfToken()
  if (csrf) headers['X-CSRF-Token'] = csrf
  let res: Response
  try {
    res = await fetch(`/api/cms/${action}${qs ? `?${qs}` : ''}`, { method: 'POST', headers, body, credentials: 'include', signal })
  } catch {
    throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new ApiError(res.status, typeof data.code === 'string' ? data.code : `http_${res.status}`, typeof data.message === 'string' ? data.message : 'No se pudo subir el archivo.')
  return data
}
