import { create } from 'zustand'
import { toast } from '../../../shared/ui/toastStore'
import { friendlyError, isAbort } from '../api/errors'
import { fetchBlob, safeFileName, saveBlob } from './download'

export type DownloadStatus = 'queued' | 'running' | 'done' | 'error' | 'canceled'

export interface DownloadItem {
  id: number
  name: string
  url: string
  status: DownloadStatus
  loaded: number
  total: number | null
  error?: string
}

const MAX_RUNNING = 3
const controllers = new Map<number, AbortController>()
let seq = 0

interface State {
  items: DownloadItem[]
  /** Encola una descarga (fetch + blob). Devuelve su id. */
  start: (name: string, url: string, expectedBytes?: number | null) => number
  cancel: (id: number) => void
  remove: (id: number) => void
  clearFinished: () => void
}

export const useDownloads = create<State>((set, get) => {
  const patch = (id: number, p: Partial<DownloadItem>) =>
    set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }))

  const pump = () => {
    const { items } = get()
    let running = items.filter((i) => i.status === 'running').length
    for (const it of items) {
      if (running >= MAX_RUNNING) break
      if (it.status !== 'queued') continue
      running++
      void run(it)
    }
  }

  const run = async (it: DownloadItem) => {
    const ctl = new AbortController()
    controllers.set(it.id, ctl)
    patch(it.id, { status: 'running' })
    try {
      const blob = await fetchBlob(it.url, {
        signal: ctl.signal,
        onProgress: (loaded, total) => patch(it.id, { loaded, total: total ?? get().items.find((x) => x.id === it.id)?.total ?? null }),
      })
      saveBlob(blob, it.name)
      patch(it.id, { status: 'done', loaded: blob.size, total: blob.size })
      toast.success(`Descarga lista: ${it.name}`)
    } catch (e) {
      if (isAbort(e) || ctl.signal.aborted) patch(it.id, { status: 'canceled' })
      else {
        const msg = friendlyError(e, 'No se pudo descargar el archivo.')
        patch(it.id, { status: 'error', error: msg })
        toast.error(`No se descargó ${it.name}. ${msg}`)
      }
    } finally {
      controllers.delete(it.id)
      pump()
    }
  }

  return {
    items: [],
    start: (name, url, expectedBytes = null) => {
      const id = ++seq
      set((s) => ({ items: [...s.items, { id, name: safeFileName(name), url, status: 'queued', loaded: 0, total: expectedBytes && expectedBytes > 0 ? expectedBytes : null }] }))
      pump()
      return id
    },
    cancel: (id) => {
      const ctl = controllers.get(id)
      if (ctl) ctl.abort()
      else patch(id, { status: 'canceled' })
      pump()
    },
    remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id || i.status === 'running') })),
    clearFinished: () => set((s) => ({ items: s.items.filter((i) => i.status === 'running' || i.status === 'queued') })),
  }
})

export const percent = (i: Pick<DownloadItem, 'loaded' | 'total'>): number | null =>
  i.total && i.total > 0 ? Math.min(100, Math.round((i.loaded / i.total) * 100)) : null
