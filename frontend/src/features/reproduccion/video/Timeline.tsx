import { useMemo, useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { IconButton } from '../../../shared/ui/IconButton'
import { formatClock, formatLocal } from '../lib/dates'
import { blocksInWindow, groupByChannel, type MediaFile } from './files'

export interface TimelineProps {
  files: MediaFile[]
  /** Ventana consultada (ms). */
  fromMs: number
  toMs: number
  channelNames?: string[]
  activeKey?: string | null
  /** Doble clic o Enter en un bloque: reproduce desde ese instante. */
  onPlay: (file: MediaFile, atMs: number, channel: number) => void
}

const ZOOMS = [24, 12, 8, 4, 1] as const

/**
 * Línea de tiempo por canal. Cada bloque es un botón (teclado: Enter reproduce desde el inicio del bloque).
 * Con ventana de más de un día se navega por días. Rojo con triángulo = alarma (nunca solo color).
 */
export function Timeline({ files, fromMs, toMs, channelNames = [], activeKey, onPlay }: TimelineProps) {
  const dayMs = 86400_000
  const first = new Date(fromMs)
  const day0 = new Date(first.getFullYear(), first.getMonth(), first.getDate()).getTime()
  const days = Math.max(1, Math.ceil((toMs - day0) / dayMs))
  const [day, setDay] = useState(0)
  const [zoomIdx, setZoomIdx] = useState(0)
  const [offsetH, setOffsetH] = useState(0)
  const hours = ZOOMS[zoomIdx]!
  const winFrom = Math.max(day0 + day * dayMs + offsetH * 3600_000, fromMs)
  const winTo = Math.min(day0 + day * dayMs + (offsetH + hours) * 3600_000, toMs + 1)
  const rows = useMemo(() => groupByChannel(files), [files])
  const maxOffset = 24 - hours
  const ticks = Array.from({ length: hours + 1 }, (_, i) => i).filter((i) => hours <= 8 || i % (hours / 4) === 0)

  if (files.length === 0) return null
  const nameOf = (c: number) => channelNames[c] || `Canal ${c + 1}`
  return (
    <section aria-label="Línea de tiempo de grabaciones" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {days > 1 && (
          <label className="flex items-center gap-2 text-sm">
            Día
            <select className="min-h-touch rounded border border-line bg-surface px-2" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: days }, (_, i) => <option key={i} value={i}>{formatLocal(new Date(day0 + i * dayMs)).slice(0, 10)}</option>)}
            </select>
          </label>
        )}
        <IconButton label="Acercar (ver menos horas)" icon={<ZoomIn className="h-5 w-5" />} disabled={zoomIdx >= ZOOMS.length - 1} onClick={() => { const z = zoomIdx + 1; setZoomIdx(z); setOffsetH(Math.min(offsetH, 24 - ZOOMS[z]!)) }} />
        <IconButton label="Alejar (ver más horas)" icon={<ZoomOut className="h-5 w-5" />} disabled={zoomIdx <= 0} onClick={() => { const z = zoomIdx - 1; setZoomIdx(z); setOffsetH(Math.min(offsetH, 24 - ZOOMS[z]!)) }} />
        {maxOffset > 0 && (
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            Desde las
            <input type="range" min={0} max={maxOffset} step={1} value={offsetH} onChange={(e) => setOffsetH(Number(e.target.value))} className="h-11 min-w-0 flex-1" aria-valuetext={`${formatClock(offsetH * 3600)}`} />
            <span className="tabular-nums text-muted">{formatClock(offsetH * 3600).slice(0, 5)}</span>
          </label>
        )}
        <span className="text-xs text-muted">Mostrando {hours} h. Doble clic o Enter sobre un bloque para reproducir.</span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[36rem]">
          <div className="relative ml-24 h-5 text-xs text-muted" aria-hidden>
            {ticks.map((h) => (
              <span key={h} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${(h / hours) * 100}%` }}>{String((offsetH + h) % 24).padStart(2, '0')}:00</span>
            ))}
          </div>
          {[...rows.entries()].map(([chn, list]) => {
            const blocks = blocksInWindow(list, winFrom, winTo)
            return (
              <div key={chn} className="flex items-center border-t border-line" role="group" aria-label={nameOf(chn)}>
                <span className="w-24 shrink-0 truncate pr-2 text-sm" title={nameOf(chn)}>{nameOf(chn)}</span>
                <div className="relative h-11 flex-1 bg-subtle">
                  {blocks.map((b) => {
                    const active = b.file.key === activeKey
                    return (
                      <button
                        key={b.file.key + chn}
                        type="button"
                        title={`${formatLocal(new Date(b.file.beginMs), true)} a ${formatLocal(new Date(b.file.endMs), true)}${b.file.isAlarm ? ' (alarma)' : ''}`}
                        aria-label={`${nameOf(chn)}, ${formatLocal(new Date(b.file.beginMs), true)}${b.file.isAlarm ? ', con alarma' : ''}`}
                        onDoubleClick={(e) => {
                          const r = e.currentTarget.parentElement!.getBoundingClientRect()
                          const at = winFrom + ((e.clientX - r.left) / (r.width || 1)) * (winTo - winFrom)
                          onPlay(b.file, Math.max(b.file.beginMs, Math.min(b.file.endMs - 1, at)), chn)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            onPlay(b.file, b.file.beginMs, chn)
                          }
                        }}
                        onClick={(e) => { if (e.detail === 0) onPlay(b.file, b.file.beginMs, chn) }}
                        style={{ left: `${b.left * 100}%`, width: `${b.width * 100}%` }}
                        className={cn('absolute inset-y-1 min-w-[6px] rounded-sm border text-[10px] leading-none', b.file.isAlarm ? 'border-danger bg-danger/70' : 'border-accent bg-accent/60', active && 'ring-2 ring-fg')}
                      >
                        {b.file.isAlarm && b.width > 0.03 ? '▲' : ''}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <p className="text-xs text-muted"><span aria-hidden className="mr-1 inline-block h-2 w-4 rounded-sm bg-accent/60 align-middle" />Grabación normal <span aria-hidden className="ml-3 mr-1 inline-block h-2 w-4 rounded-sm bg-danger/70 align-middle" />▲ Grabación con alarma</p>
    </section>
  )
}
