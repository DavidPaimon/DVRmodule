import { readCsrfToken } from '../../../shared/api/client'
import { ApiError } from '../../../shared/api/ApiError'

/** Guarda un blob como archivo (sin navegar a ninguna URL del servidor). */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

async function toError(res: Response): Promise<ApiError> {
  let message = 'No se pudo descargar el archivo.'
  let code = `http_${res.status}`
  try {
    const j = (await res.json()) as { code?: string; message?: string }
    if (j.message) message = j.message
    if (j.code) code = j.code
  } catch {
    // Sin cuerpo JSON.
  }
  return new ApiError(res.status, code, message)
}

export interface FetchBlobOptions {
  signal?: AbortSignal
  onProgress?: (loaded: number, total: number | null) => void
  method?: 'GET' | 'POST'
  body?: unknown
}

/** Descarga por fetch + blob con progreso (ESPEC §5: el token CSRF va en cabecera). */
export async function fetchBlob(url: string, opts: FetchBlobOptions = {}): Promise<Blob> {
  const headers: Record<string, string> = {}
  const csrf = readCsrfToken()
  if (csrf) headers['X-CSRF-Token'] = csrf
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers,
      credentials: 'include',
      signal: opts.signal,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    })
  } catch (e) {
    if (opts.signal?.aborted) throw e
    throw new ApiError(0, 'network', 'Sin conexión con el servidor. Revisa tu red.')
  }
  if (!res.ok) throw await toError(res)
  const type = res.headers.get('Content-Type') ?? 'application/octet-stream'
  const len = Number(res.headers.get('Content-Length'))
  const total = Number.isFinite(len) && len > 0 ? len : null
  if (!res.body) {
    const b = await res.blob()
    opts.onProgress?.(b.size, b.size)
    return b
  }
  const reader = res.body.getReader()
  const chunks: BlobPart[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.byteLength
    opts.onProgress?.(loaded, total)
  }
  if (type.includes('application/json')) {
    const text = await new Blob(chunks).text()
    try {
      const j = JSON.parse(text) as { message?: string }
      throw new ApiError(422, 'cms_error', j.message ?? 'El servidor rechazó la descarga.')
    } catch (e) {
      if (e instanceof ApiError) throw e
    }
  }
  return new Blob(chunks, { type })
}

/** Texto de archivo seguro (sin separadores de ruta ni caracteres de control). */
export function safeFileName(name: string, fallback = 'archivo'): string {
  // eslint-disable-next-line no-control-regex
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim()
  return clean || fallback
}

export function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return '﻿' + [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n')
}
