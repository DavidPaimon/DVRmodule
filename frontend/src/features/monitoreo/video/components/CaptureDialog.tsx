import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Select } from '../../../../shared/ui/Select'
import { ApiError } from '../../../../shared/api/ApiError'
import { capturePicture } from '../api/device'
import { errorMessage, resultMessage, type DeviceResult } from '../api/commandResult'
import { imageUrl } from '../api/media'
import { beginCapture, lockChannel, useCaptures } from '../captures'
import { num } from '../format'
import type { MonitorVehicle } from '../../types'
import { ConfirmCommand } from './ConfirmCommand'
import { channelCount, channelLabel, vehicleName, videoDevice } from './devices'

/** Captura de imagen frontal del canal elegido; se guarda en la lista de archivos de la sesión. */
export function CaptureDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const dev = videoDevice(vehicle)
  const channels = Math.max(1, channelCount(vehicle))
  const [channel, setChannel] = useState('0')
  const [confirm, setConfirm] = useState(false)
  const add = useCaptures((s) => s.add)
  const name = vehicleName(vehicle)
  const devIdno = dev?.id ?? ''
  const chn = Number(channel)

  const run = async (): Promise<DeviceResult[]> => {
    const slot = beginCapture(devIdno, chn)
    if (!slot.ok) return [{ devIdno, ok: false, message: slot.reason }]
    try {
      const r = await capturePicture(devIdno, chn, 0)
      if (r?.result !== 0 || !r.FPATH) return [{ devIdno, ok: false, message: resultMessage(r?.result) }]
      add({ vehicleKey: String(vehicle.id), devIdno, channel: chn, time: Date.now(), path: r.FPATH, length: num(r.FLENGTH), offset: num(r.FOFFSET) ?? 0, name: `${name}_CH${chn + 1}_${Date.now()}.jpg` })
      return [{ devIdno, ok: true, message: 'Imagen guardada en «Archivos».' }]
    } catch (e) {
      if (e instanceof ApiError && e.code === 'timeout') lockChannel(devIdno, chn)
      return [{ devIdno, ok: false, message: errorMessage(e) }]
    } finally {
      slot.end()
    }
  }

  if (!dev) return null
  return (
    <>
      <Dialog
        open={open && !confirm}
        onClose={onClose}
        title={`Capturar imagen · ${name}`}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button onClick={() => setConfirm(true)} disabled={!vehicle.live.online}>Capturar imagen</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {!vehicle.live.online && <p role="status" className="text-sm">El equipo está fuera de línea: la captura solo funciona con el equipo conectado.</p>}
          <Select label="Cámara" value={channel} onChange={(e) => setChannel(e.target.value)} options={Array.from({ length: channels }, (_, i) => ({ value: String(i), label: channelLabel(vehicle, i) }))} />
        </div>
      </Dialog>
      <ConfirmCommand
        open={open && confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar captura"
        vehicleName={name}
        effect={`Pide al equipo una foto de ${channelLabel(vehicle, chn)} y la guarda en el servidor.`}
        devices={[devIdno]}
        confirmLabel="Capturar imagen"
        successMessage="Imagen capturada."
        closeOnSuccess
        run={run}
        onDone={(r) => {
          if (r.every((x) => x.ok)) onClose()
        }}
      />
    </>
  )
}

export function CaptureViewer({ capture, onClose }: { capture: { devIdno: string; path: string; length: number | null; offset: number; name: string } | null; onClose: () => void }) {
  return (
    <Dialog open={!!capture} onClose={onClose} title="Imagen capturada" footer={<Button onClick={onClose}>Cerrar</Button>}>
      {capture && <img src={imageUrl(capture)} alt={capture.name} className="max-h-[60vh] w-full object-contain" />}
    </Dialog>
  )
}
