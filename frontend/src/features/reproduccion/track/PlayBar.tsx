import { Pause, Play, Square, StepBack } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { formatLocal } from '../lib/dates'
import type { FocusMode } from './TrackMap'
import { MAX_LEVEL, MIN_LEVEL, stepTiming, type usePlayer } from './usePlayer'
import type { TrackPoint } from './types'

type Player = ReturnType<typeof usePlayer>

export interface PlayBarProps {
  player: Player
  points: TrackPoint[]
  searching: boolean
  focusMode: FocusMode
  onFocusMode: (m: FocusMode) => void
}

export function PlayBar({ player, points, searching, focusMode, onFocusMode }: PlayBarProps) {
  const n = points.length
  const p = points[player.index]
  const disabled = n < 2
  const { intervalMs, stride } = stepTiming(player.level)
  const km = p?.rangeKm !== null && p?.rangeKm !== undefined ? (p.rangeKm / 1000).toFixed(2).replace('.', ',') : '-'
  return (
    <div className="flex flex-col gap-2 border-t border-line bg-surface p-3" role="group" aria-label="Reproducción del recorrido">
      <div className="flex flex-wrap items-center gap-2">
        <IconButton label="Reproducir hacia atrás" icon={<StepBack className="h-5 w-5" />} disabled={disabled} onClick={() => player.play(-1)} />
        {player.playing ? (
          <Button onClick={player.pause} aria-label="Pausar"><Pause aria-hidden className="h-4 w-4" />Pausar</Button>
        ) : (
          <Button onClick={() => player.play(1)} disabled={disabled || searching} title={searching ? 'Espera a que termine la carga del recorrido' : undefined}>
            <Play aria-hidden className="h-4 w-4" />Reproducir
          </Button>
        )}
        <IconButton label="Detener y volver al inicio" icon={<Square className="h-5 w-5" />} disabled={disabled} onClick={player.stop} />
        <label className="flex min-h-touch items-center gap-2 text-sm">
          Modo
          <select value={focusMode} onChange={(e) => onFocusMode(e.target.value as FocusMode)} className="min-h-touch rounded border border-line bg-surface px-2">
            <option value="vehicle">El vehículo se mueve</option>
            <option value="map">El mapa sigue al vehículo</option>
          </select>
        </label>
        <label className="flex min-h-touch items-center gap-2 text-sm">
          Velocidad
          <input type="range" min={MIN_LEVEL} max={MAX_LEVEL} step={1} value={player.level} onChange={(e) => player.setLevel(Number(e.target.value))} className="h-11 w-28" aria-valuetext={`Nivel ${player.level} de ${MAX_LEVEL}, ${stride > 1 ? `${stride} puntos` : '1 punto'} cada ${Math.round(intervalMs)} ms`} />
          <span className="tabular-nums text-muted">{player.level}/{MAX_LEVEL}</span>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <label className="sr-only" htmlFor="trk-progress">Posición en el recorrido</label>
        <input id="trk-progress" type="range" min={0} max={Math.max(0, n - 1)} value={player.index} disabled={disabled} onChange={(e) => player.seek(Number(e.target.value))} className="h-11 min-w-0 flex-1" aria-valuetext={p ? `Punto ${player.index + 1} de ${n}, ${formatLocal(new Date(p.timeMs), true)}` : undefined} />
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-muted" aria-live="off">
        <span>Punto {n ? player.index + 1 : 0} de {n}{searching ? ' (cargando)' : ''}</span>
        <span>{p ? formatLocal(new Date(p.timeMs), true) : '-'}</span>
        <span>{p ? `${p.speed.toFixed(0)} km/h` : '-'}</span>
        <span>{km} km</span>
      </p>
    </div>
  )
}
