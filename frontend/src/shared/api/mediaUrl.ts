export type MediaParams = Record<string, string | number | boolean | undefined | null>

/** URL del proxy de medios del BFF (`/api/media/<ruta>`). Nunca lleva jsession: lo inyecta el servidor. Ver docs/media-proxy.md. */
export function mediaUrl(path: string, params?: MediaParams): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null) qs.set(k, String(v))
  const q = qs.toString()
  return `/api/media/${path.replace(/^\/+/, '')}${q ? `?${q}` : ''}`
}
