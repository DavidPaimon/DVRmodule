import { useRef, useState } from 'react'
import { Ear, Mic } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { listenUrl } from '../api/media'
import { useCan, PRIV } from '../privileges'
import { useStream } from '../player/useStream'
import type { MonitorVehicle } from '../../types'
import { videoDevice } from './devices'

/** Escucha del micrófono del equipo (FLV de solo audio por el proxy). Cierra solo a los 5 min. */
export function ListenControl({ vehicle, autoCloseMin = 5 }: { vehicle: MonitorVehicle; autoCloseMin?: number }) {
  const can = useCan(PRIV.listen)
  const ref = useRef<HTMLAudioElement>(null)
  const [on, setOn] = useState(false)
  const dev = videoDevice(vehicle)
  const s = useStream(ref, {
    enabled: on && !!dev,
    deps: [dev?.id ?? ''],
    hasVideo: false,
    source: async () => ({ url: listenUrl(dev!.id, -1), type: 'flv' }),
    autoCloseMs: autoCloseMin * 60_000,
    onAutoClose: () => setOn(false),
  })
  if (!can || !dev) return null
  const text = s.state === 'playing' ? 'Escuchando' : s.state === 'loading' ? 'Conectando…' : on ? s.message : vehicle.live.online ? '' : 'Equipo fuera de línea'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <audio ref={ref} className="hidden" />
      <Button variant={on ? 'primary' : 'secondary'} aria-pressed={on} onClick={() => setOn(!on)} disabled={!vehicle.live.online && !on}>
        <Ear aria-hidden className="h-4 w-4" /> {on ? 'Dejar de escuchar' : 'Escuchar'}
      </Button>
      {text && <span role="status" className="text-sm text-muted">{text}</span>}
    </div>
  )
}

/** El proxy de medios no soporta audio bidireccional (PCM por WebSocket): el botón se muestra, deshabilitado, con la razón. */
export function IntercomControl() {
  const can = useCan(PRIV.talkback)
  if (!can) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" disabled aria-describedby="intercom-why">
        <Mic aria-hidden className="h-4 w-4" /> Interfono
      </Button>
      <span id="intercom-why" className="text-sm text-muted">
        No disponible: el servidor de medios de esta plataforma aún no admite audio de ida y vuelta.
      </span>
    </div>
  )
}
