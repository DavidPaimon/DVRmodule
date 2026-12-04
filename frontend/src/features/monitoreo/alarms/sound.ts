import { create } from 'zustand'

const KEY = 'alarmas.silencio'
const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** Control de silencio de los avisos sonoros (se recuerda por navegador). */
export const useSoundSettings = create<{ muted: boolean; setMuted: (m: boolean) => void }>((set) => ({
  muted: read(),
  setMuted: (muted) => {
    try {
      localStorage.setItem(KEY, muted ? '1' : '0')
    } catch {
      /* sin almacenamiento: solo en memoria */
    }
    set({ muted })
  },
}))

const MAX_QUEUE = 100
let ctx: AudioContext | null = null
let queued = 0
let lastAt = 0

/**
 * Aviso sonoro corto (dos tonos). Los `.mp3` del CMS no están disponibles; se genera con Web Audio.
 * El navegador exige un gesto previo del usuario: si no lo hay, falla en silencio. Limitado a un aviso cada 3 s y 100 en cola.
 */
export function playAlarmBeep(now: number = Date.now()): boolean {
  if (useSoundSettings.getState().muted) return false
  if (now - lastAt < 3000 || queued >= MAX_QUEUE) return false
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return false
    ctx ??= new Ctor()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    const c = ctx
    lastAt = now
    queued += 1
    ;[880, 660].forEach((freq, i) => {
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.frequency.value = freq
      gain.gain.value = 0.15
      osc.connect(gain).connect(c.destination)
      const t = c.currentTime + i * 0.22
      osc.start(t)
      osc.stop(t + 0.18)
      if (i === 1) osc.onended = () => void (queued = Math.max(0, queued - 1))
    })
    return true
  } catch {
    queued = Math.max(0, queued - 1)
    return false
  }
}
