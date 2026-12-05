import { create } from 'zustand'
import { cmsPost } from '../../../shared/api/cmsPost'

/**
 * Preferencias de video (`ttxvideo/siteInfo.js`, pestaña «Parámetros de video»). El CMS las guarda en cookies del
 * navegador y solo envía al servidor los dos tiempos de cierre (`StandardUserAction_setParamInfos`). Aquí van a
 * localStorage (sin datos sensibles) y los dos tiempos se sincronizan igual que el CMS.
 */
export interface VideoPrefs {
  /** Calidad inicial: 1 secundaria (defecto del CMS), 0 principal (`RequestVideo`). */
  stream: 0 | 1
  /** Minutos para cerrar la escucha sola (`Speak`, 0 = no cerrar). */
  speakMin: number
  /** Minutos para cerrar el video solo (`VideoSet`, 0 = no cerrar). */
  videoMin: number
  /** Abrir la calidad principal al verlo en pantalla completa (`EnableBigScreenPreviewMainStream`). */
  mainStreamOnBigScreen: boolean
  /** Avisar si el ACC del equipo está apagado al abrir video (`EnableAccCloseVideoTip`, defecto sí). */
  accOffTip: boolean
}

export const DEFAULT_PREFS: VideoPrefs = { stream: 1, speakMin: 5, videoMin: 5, mainStreamOnBigScreen: false, accOffTip: true }
const KEY = 'monitoreo.video.prefs'

export function sanitizePrefs(raw: unknown): VideoPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const min = (v: unknown, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1440 ? v : d)
  return {
    stream: r.stream === 0 ? 0 : 1,
    speakMin: min(r.speakMin, DEFAULT_PREFS.speakMin),
    videoMin: min(r.videoMin, DEFAULT_PREFS.videoMin),
    mainStreamOnBigScreen: r.mainStreamOnBigScreen === true,
    accOffTip: r.accOffTip !== false,
  }
}

function load(): VideoPrefs {
  try {
    return sanitizePrefs(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return DEFAULT_PREFS
  }
}

interface PrefsStore {
  prefs: VideoPrefs
  set: (p: VideoPrefs) => void
}
export const useVideoPrefs = create<PrefsStore>((set) => ({
  prefs: load(),
  set: (prefs) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      /* sin almacenamiento */
    }
    set({ prefs })
  },
}))

/**
 * Sincroniza los tiempos con el servidor como el CMS: `POST StandardUserAction_setParamInfos` con `p1` = tiempo de escucha y
 * `p3` = tiempo de video (así lo envía `siteInfo.js`; el CMS guarda `param3` = escucha y `param1` = video al leerlos).
 */
export const syncPrefsToServer = (p: VideoPrefs) => cmsPost<unknown>('StandardUserAction_setParamInfos', { p1: p.speakMin, p3: p.videoMin })
