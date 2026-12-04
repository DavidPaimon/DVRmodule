import type { StreamFormat } from '../api/media'

export interface Engine {
  destroy: () => void
}
export interface EngineHandlers {
  onPlaying: () => void
  onFatal: (detail?: string) => void
}

/** Crea el reproductor (hls.js o mpegts.js, cargados bajo demanda) sobre un `<video>`/`<audio>`. `destroy()` cierra la conexión. */
export async function createEngine(kind: StreamFormat, media: HTMLMediaElement, url: string, h: EngineHandlers, opts: { hasVideo?: boolean } = {}): Promise<Engine> {
  const hasVideo = opts.hasVideo ?? true
  const onPlaying = () => h.onPlaying()
  media.addEventListener('playing', onPlaying)
  const detach = () => media.removeEventListener('playing', onPlaying)

  if (kind === 'hls') {
    const { default: Hls } = await import('hls.js')
    if (!Hls.isSupported()) {
      if (media.canPlayType('application/vnd.apple.mpegurl')) {
        media.src = url
        void media.play().catch(() => {})
        return { destroy: () => { detach(); media.removeAttribute('src'); media.load() } }
      }
      detach()
      throw new Error('Este navegador no reproduce HLS.')
    }
    const hls = new Hls({ lowLatencyMode: true, enableWorker: true })
    hls.on(Hls.Events.ERROR, (_e, data) => {
      if (data.fatal) h.onFatal(String(data.details ?? data.type))
    })
    hls.on(Hls.Events.MANIFEST_PARSED, () => void media.play().catch(() => {}))
    hls.loadSource(url)
    hls.attachMedia(media)
    return { destroy: () => { detach(); hls.destroy() } }
  }

  const mod = await import('mpegts.js')
  const mpegts = mod.default
  if (!mpegts.isSupported()) {
    detach()
    throw new Error('Este navegador no reproduce FLV.')
  }
  const player = mpegts.createPlayer({ type: 'flv', isLive: true, url, hasVideo, hasAudio: !hasVideo }, { enableWorker: true, liveBufferLatencyChasing: true, lazyLoad: false })
  player.on(mpegts.Events.ERROR, (type: string, detail: string) => h.onFatal(`${type}:${detail}`))
  player.attachMediaElement(media)
  player.load()
  void Promise.resolve(player.play()).catch(() => {})
  return {
    destroy: () => {
      detach()
      try {
        player.pause()
        player.unload()
        player.detachMediaElement()
      } finally {
        player.destroy()
      }
    },
  }
}
