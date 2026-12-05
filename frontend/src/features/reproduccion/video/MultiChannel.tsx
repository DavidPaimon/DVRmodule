import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Dialog } from '../../../shared/ui/Dialog'
import { CHANNEL_START_DELAY_MS } from '../lib/vehicleRules'
import { channelsOf, type MediaFile } from './files'
import { VideoPlayer } from './VideoPlayer'

/** Canales que se pueden abrir a la vez: un archivo con varios canales (`chnMask`). */
export const hasManyChannels = (f: MediaFile): boolean => channelsOf(f).length > 1

/** Retraso de arranque del canal `i`: en JT1078 el CMS espera 5 s entre canales. */
export const startDelay = (i: number, jt1078: boolean): number => (jt1078 ? i * CHANNEL_START_DELAY_MS : 0)

/** Reproducción de varios canales del mismo archivo en cuadrícula (VideoReplay `initMulPanel`). */
export function MultiChannelDialog({ file, plate, channelNames, jt1078, onClose }: { file: MediaFile | null; plate: string; channelNames?: string[]; jt1078: boolean; onClose: () => void }) {
  const all = useMemo(() => (file ? channelsOf(file) : []), [file])
  const [chosen, setChosen] = useState<number[]>([])
  const [playing, setPlaying] = useState<number[] | null>(null)
  const [armed, setArmed] = useState(0)
  const [prev, setPrev] = useState<MediaFile | null>(null)
  if (file !== prev) { setPrev(file); setChosen(file ? channelsOf(file).slice(0, 4) : []); setPlaying(null); setArmed(0) }
  useEffect(() => {
    if (!playing) return
    const timers = playing.map((_, i) => setTimeout(() => setArmed((a) => Math.max(a, i + 1)), startDelay(i, jt1078)))
    return () => timers.forEach(clearTimeout)
  }, [playing, jt1078])
  const name = (c: number) => channelNames?.[c] || `Canal ${c + 1}`
  return (
    <Dialog open={!!file} onClose={onClose} title={`Varios canales · ${plate}`}>
      {!playing ? (
        <div className="flex flex-col gap-3">
          <fieldset className="flex flex-wrap gap-x-4"><legend className="mb-1 text-sm font-medium">Canales a reproducir (hasta 4)</legend>
            {all.map((c) => <Checkbox key={c} label={name(c)} checked={chosen.includes(c)} disabled={!chosen.includes(c) && chosen.length >= 4} onChange={(e) => setChosen(e.target.checked ? [...chosen, c] : chosen.filter((x) => x !== c))} />)}
          </fieldset>
          {jt1078 && <p className="text-xs text-muted">Equipo JT1078: los canales arrancan uno a uno, con 5 segundos entre cada uno.</p>}
          <div><Button onClick={() => { setArmed(0); setPlaying([...chosen].sort((a, b) => a - b)) }} disabled={chosen.length === 0}>Reproducir {chosen.length} {chosen.length === 1 ? 'canal' : 'canales'}</Button></div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {playing.map((c, i) => (
              <div key={c} className="flex flex-col gap-1">
                <span className="text-sm font-medium">{name(c)}</span>
                {i < armed ? <VideoPlayer target={{ file: file!, channel: c, startSec: 0 }} title={`${plate} · ${name(c)}`} /> : <div role="status" className="flex aspect-video items-center justify-center rounded bg-subtle text-sm text-muted">Esperando para iniciar…</div>}
              </div>
            ))}
          </div>
          <div><Button variant="secondary" onClick={() => setPlaying(null)}>Elegir otros canales</Button></div>
        </div>
      )}
    </Dialog>
  )
}
