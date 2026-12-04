import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Select } from '../../../../shared/ui/Select'
import { sendTts } from '../api/device'
import { toDeviceResult } from '../api/commandResult'
import type { MonitorVehicle } from '../../types'
import { TTS_MAX, TTS_TYPES } from '../constants'
import { ConfirmCommand } from './ConfirmCommand'
import { vehicleName } from './devices'

/** Envía un mensaje de texto/voz al terminal. */
export function TtsDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const devices = vehicle.devIdnos.length ? vehicle.devIdnos : vehicle.devices.map((d) => d.id)
  const [dev, setDev] = useState(devices[0] ?? '')
  const [text, setText] = useState('')
  const [bits, setBits] = useState<number[]>([8])
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')
  const name = vehicleName(vehicle)
  const clean = text.replace(/[\r\n]+/g, ' ').trim()
  const flag = bits.reduce((a, b) => a | b, 0)
  const types = TTS_TYPES.filter((t) => bits.includes(t.bit)).map((t) => t.label)

  const submit = () => {
    if (!clean) return setErr('Escribe el mensaje.')
    if (clean.length > TTS_MAX) return setErr(`El mensaje no puede pasar de ${TTS_MAX} caracteres.`)
    if (flag === 0) return setErr('Elige al menos un tipo de mensaje.')
    setErr('')
    setConfirm(true)
  }

  return (
    <>
      <Dialog
        open={open && !confirm}
        onClose={onClose}
        title={`Enviar mensaje · ${name}`}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button onClick={submit}>Enviar mensaje</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {devices.length > 1 && <Select label="Equipo" value={dev} onChange={(e) => setDev(e.target.value)} options={devices.map((d) => ({ value: d, label: d }))} />}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tts-text" className="text-sm font-medium">Mensaje</label>
            <textarea id="tts-text" rows={4} value={text} maxLength={TTS_MAX + 50} onChange={(e) => setText(e.target.value)} aria-describedby="tts-count" aria-invalid={err ? true : undefined} className="w-full rounded border border-line bg-surface p-3 text-base" />
            <p id="tts-count" className={clean.length > TTS_MAX ? 'text-sm text-danger' : 'text-sm text-muted'}>{clean.length} de {TTS_MAX} caracteres</p>
          </div>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-sm font-medium">Cómo se entrega</legend>
            {TTS_TYPES.map((t) => (
              <Checkbox key={t.bit} label={t.label} checked={bits.includes(t.bit)} onChange={(e) => setBits(e.target.checked ? [...bits, t.bit] : bits.filter((b) => b !== t.bit))} />
            ))}
          </fieldset>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </div>
      </Dialog>
      <ConfirmCommand
        open={open && confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar mensaje"
        vehicleName={name}
        effect={<>Envía «{clean.length > 80 ? `${clean.slice(0, 80)}…` : clean}» como {types.join(', ').toLowerCase()}.</>}
        devices={[dev]}
        confirmLabel="Enviar mensaje"
        successMessage={`Mensaje enviado a ${name}.`}
        closeOnSuccess
        run={async () => [await toDeviceResult(dev, () => sendTts(dev, clean, flag, name))]}
        onDone={(r) => {
          if (r.every((x) => x.ok)) {
            setText('')
            setConfirm(false)
            onClose()
          }
        }}
      />
    </>
  )
}
