import { mediaUrl } from '../../../shared/api/mediaUrl'

export interface AttachmentSource {
  kind: 'image' | 'video'
  /** URL del proxy del BFF (nunca lleva jsession). */
  src: string
  name: string
}

/** El CMS envía FPATH con doble codificación; se decodifica hasta dejar una ruta legible. */
function decodeFully(v: string): string {
  let cur = v
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(cur)
      if (next === cur) break
      cur = next
    } catch {
      break
    }
  }
  return cur
}

const nameOf = (path: string, kind: 'image' | 'video') => path.split('/').pop() || (kind === 'image' ? 'alarma.jpg' : 'alarma.mp4')

/**
 * Convierte la URL `fsl` del servidor de archivos del CMS (`...FPATH=..&FLENGTH=..&FOFFSET=..`) en una URL del proxy
 * `/api/media/*`. Devuelve null si no se reconoce la forma (se avisa en pantalla; ver huecos del cierre de C1).
 */
export function attachmentSource(url: string, kind: 'image' | 'video', devIdno: string): AttachmentSource | null {
  let params: URLSearchParams
  try {
    params = new URL(url, 'http://placeholder.invalid').searchParams
  } catch {
    return null
  }
  const get = (k: string) => params.get(k) ?? params.get(k.toLowerCase())
  const rawPath = get('FPATH')
  const length = Number(get('FLENGTH'))
  if (!rawPath || !Number.isFinite(length) || length <= 0) return null
  const path = decodeFully(rawPath)
  if (!path.startsWith('/') || path.includes('..')) return null
  const offset = Number(get('FOFFSET')) || 0
  const name = nameOf(path, kind)
  if (kind === 'image') return { kind, name, src: mediaUrl('alarm-image', { path, length, offset, name }) }
  return { kind, name, src: mediaUrl('download', { devIdno, path, length, offset, mtype: 1, name, storage: true }) }
}
