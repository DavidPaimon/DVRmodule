/** Aviso sonoro por nivel de riesgo (1 bajo, 2 medio, 3 alto): pitidos distintos. Sin audio disponible no hace nada. */
let ctx: AudioContext | null = null

export function playRiskSound(level: number): void {
  try {
    const Ctor: typeof AudioContext | undefined = typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
    if (!Ctor) return
    ctx ??= new Ctor()
    const beeps = Math.max(1, Math.min(3, level))
    for (let i = 0; i < beeps; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 440 + level * 180
      gain.gain.value = 0.08
      osc.connect(gain).connect(ctx.destination)
      const t = ctx.currentTime + i * 0.22
      osc.start(t)
      osc.stop(t + 0.15)
    }
  } catch {
    /* sin permiso de audio: el aviso visual basta */
  }
}

/** Cola con separación de 1,5 s entre avisos (como el reproductor original). */
export class SoundQueue {
  private q: number[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  constructor(private readonly play: (level: number) => void = playRiskSound, private readonly gapMs = 1500) {}
  push(levels: number[]): void {
    this.q.push(...levels)
    if (!this.timer) this.next()
  }
  private next(): void {
    const level = this.q.shift()
    if (level === undefined) {
      this.timer = null
      return
    }
    this.play(level)
    this.timer = setTimeout(() => this.next(), this.gapMs)
  }
  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.q = []
  }
}
