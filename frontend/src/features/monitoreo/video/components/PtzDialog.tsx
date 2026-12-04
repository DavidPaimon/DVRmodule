import { useEffect, useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Select } from '../../../../shared/ui/Select'
import { LivePlayerCell } from '../player/LivePlayerCell'
import type { StreamState } from '../player/useStream'
import type { MonitorVehicle } from '../../types'
import { PtzPanel } from './PtzPanel'
import { channelCount, channelLabel, vehicleName, videoDevice } from './devices'

/** Cámara en vivo de un canal con su panel PTZ y de color (el CMS exige imagen en vivo para mover la cámara). */
export function PtzDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const dev = videoDevice(vehicle)
  const [channel, setChannel] = useState('0')
  const [active, setActive] = useState(false)
  const [state, setState] = useState<StreamState>('idle')
  const ch = Number(channel)
  useEffect(() => {
    if (!open) setActive(false)
  }, [open])
  if (!dev) return null
  return (
    <Dialog open={open} onClose={onClose} title={`Cámara PTZ · ${vehicleName(vehicle)}`} footer={<Button onClick={onClose}>Cerrar</Button>}>
      <div className="flex flex-col gap-4">
        <Select label="Canal" value={channel} onChange={(e) => { setChannel(e.target.value); setActive(false) }} options={Array.from({ length: Math.max(1, channelCount(vehicle)) }, (_, i) => ({ value: String(i), label: channelLabel(vehicle, i) }))} />
        {open && (
          <LivePlayerCell devIdno={dev.id} channel={ch} title={channelLabel(vehicle, ch)} stream={1} online={vehicle.live.online} active={active} onActiveChange={setActive} onStateChange={setState} />
        )}
        <PtzPanel vehicle={vehicle} devIdno={dev.id} channel={ch} channelLabel={channelLabel(vehicle, ch)} playing={state === 'playing'} />
      </div>
    </Dialog>
  )
}
