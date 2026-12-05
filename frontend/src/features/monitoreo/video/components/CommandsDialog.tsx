import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { PasswordInput } from '../../../../shared/ui/PasswordInput'
import { Select } from '../../../../shared/ui/Select'
import { cn } from '../../../../shared/lib/cn'
import { useAuth } from '../../../auth/store'
import { sendControl, setGpsInterval } from '../api/device'
import { toDeviceResult } from '../api/commandResult'
import type { MonitorVehicle } from '../../types'
import { ctrlOptionsFor, ctrlTypeValue, type CtrlOption } from '../constants'
import { ConfirmCommand } from './ConfirmCommand'
import { channelCount, channelLabel, gpsDevice, vehicleName, videoDevice } from './devices'

type Step = null | 'cmd' | 'gps'
type Kind = 'gps' | 'video'

/**
 * Comandos al vehículo, como `vehicleControl.html` y `gpsReportInterval.html` del CMS: con dos equipos se elige GPS o
 * video; «Control» y «Grabación» son las dos variantes (`vehicleControlType` 1 y 2); grabar admite varios canales.
 */
export function CommandsDialog({ vehicle, open, onClose, initial = 'control' }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void; initial?: 'control' | 'recording' }) {
  const account = useAuth((s) => s.me?.account ?? '')
  const gps = gpsDevice(vehicle)
  const video = videoDevice(vehicle)
  const two = !!gps && !!video && gps.id !== video.id
  const [kind, setKind] = useState<Kind>('gps')
  const [group, setGroup] = useState<'control' | 'recording'>(initial)
  const dev = (two ? (kind === 'gps' ? gps : video) : (gps ?? video))?.id ?? ''
  const options = ctrlOptionsFor(group)
  const [ctrl, setCtrl] = useState(String(options[0]!.id))
  const [chans, setChans] = useState<number[]>([0])
  const [disk, setDisk] = useState('0')
  const [pwd, setPwd] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [secs, setSecs] = useState('60')
  const [step, setStep] = useState<Step>(null)
  const opt: CtrlOption = options.find((o) => String(o.id) === ctrl) ?? options[0]!
  const name = vehicleName(vehicle)
  const secsNum = /^\d{1,4}$/.test(secs) ? Number(secs) : NaN
  const secsOk = secsNum >= 0 && secsNum <= 3600
  const channels = Math.max(1, channelCount(vehicle))
  const isChannelCmd = opt.id === 9 || opt.id === 10
  const extra: number | number[] = opt.id === 14 ? Number(disk) : chans
  const extraLabel = opt.id === 14 ? (disk === '0' ? 'Disco 1' : 'Disco 2') : isChannelCmd ? chans.map((c) => `CH${c + 1}`).join(', ') : ''
  const close = () => {
    setPwd('')
    setStep(null)
    onClose()
  }
  const switchGroup = (g: 'control' | 'recording') => {
    setGroup(g)
    setCtrl(String(ctrlOptionsFor(g)[0]!.id))
  }

  const submitCmd = () => {
    if (isChannelCmd && chans.length === 0) return setPwdError('Elige al menos un canal.')
    if (!pwd) return setPwdError('Escribe tu contraseña para autorizar el comando.')
    setPwdError('')
    setStep('cmd')
  }

  const commandForm = (
    <form className="flex flex-col gap-4 py-3" onSubmit={(e) => { e.preventDefault(); submitCmd() }}>
      {two && (
        <Select label="Equipo" value={kind} onChange={(e) => setKind(e.target.value as Kind)} options={[{ value: 'gps', label: `Equipo GPS (${gps?.id})` }, { value: 'video', label: `Equipo de video (${video?.id})` }]} />
      )}
      <Select label="Comando" value={String(opt.id)} onChange={(e) => { setCtrl(e.target.value); setPwdError('') }} options={options.map((o) => ({ value: String(o.id), label: o.label }))} />
      <p className="text-sm text-muted">{opt.effect} No todos los equipos admiten todos los comandos.</p>
      {isChannelCmd && (
        <fieldset className="flex flex-col">
          <legend className="mb-1 text-sm font-medium">Canales</legend>
          <div className="flex flex-wrap gap-x-4">
            {Array.from({ length: channels }, (_, i) => (
              <Checkbox key={i} label={channelLabel(vehicle, i)} checked={chans.includes(i)} onChange={(e) => setChans(e.target.checked ? [...chans, i].sort((a, b) => a - b) : chans.filter((c) => c !== i))} />
            ))}
          </div>
        </fieldset>
      )}
      {opt.id === 14 && <Select label="Disco" value={disk} onChange={(e) => setDisk(e.target.value)} options={[{ value: '0', label: 'Disco 1' }, { value: '1', label: 'Disco 2' }]} />}
      <PasswordInput label="Tu contraseña" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} error={pwdError || undefined} hint="Se pide de nuevo para autorizar el comando. No se guarda." />
      <div><Button type="submit" variant={opt.danger ? 'danger' : 'primary'} disabled={!dev}>Enviar comando</Button></div>
    </form>
  )

  return (
    <>
      <Dialog open={open && step === null} onClose={close} title={`Comandos · ${name}`} footer={<Button variant="secondary" onClick={close}>Cerrar</Button>}>
        <div className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="Tipo de comando" className="flex w-fit overflow-hidden rounded border border-line">
            {([['control', 'Control del vehículo'], ['recording', 'Grabación']] as const).map(([g, label]) => (
              <button key={g} type="button" role="radio" aria-checked={group === g} onClick={() => switchGroup(g)} className={cn('min-h-touch px-3 text-sm', group === g ? 'bg-accent text-accent-fg' : 'bg-surface hover:bg-subtle')}>
                {label}
              </button>
            ))}
          </div>
          {commandForm}
          <form className="flex flex-col gap-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (secsOk && gps) setStep('gps') }}>
            <h3 className="text-sm font-semibold">Intervalo de reporte GPS</h3>
            <Input label="Segundos entre reportes" inputMode="numeric" value={secs} onChange={(e) => setSecs(e.target.value)} hint="De 0 a 3600. Con 0 el equipo no envía posición. Se envía al equipo GPS del vehículo." error={secsOk ? undefined : 'Escribe un número entre 0 y 3600.'} />
            <div><Button type="submit" variant="secondary" disabled={!secsOk || !gps}>Configurar intervalo</Button></div>
          </form>
        </div>
      </Dialog>

      <ConfirmCommand
        open={open && step === 'cmd'}
        onClose={() => setStep(null)}
        title="Confirmar comando"
        vehicleName={name}
        effect={<>{opt.label}{extraLabel ? ` (${extraLabel})` : ''}. {opt.effect}</>}
        devices={[dev]}
        danger={opt.danger}
        confirmLabel={opt.label}
        successMessage={`${opt.label}: enviado a ${name}.`}
        run={async () => {
          const r = await toDeviceResult(dev, () => sendControl(dev, ctrlTypeValue(opt.id, extra), account, pwd), undefined, { oneMeansOffline: true })
          setPwd('')
          return [r]
        }}
      />
      <ConfirmCommand
        open={open && step === 'gps'}
        onClose={() => setStep(null)}
        title="Confirmar intervalo de reporte"
        vehicleName={name}
        effect={secsNum === 0 ? 'El equipo dejará de enviar su posición.' : `El equipo enviará su posición cada ${secsNum} segundos.`}
        devices={[gps?.id ?? '']}
        danger={secsNum === 0}
        confirmLabel="Configurar intervalo"
        successMessage={`Intervalo de ${secsNum} s configurado.`}
        run={async () => [await toDeviceResult(gps!.id, () => setGpsInterval(gps!.id, secsNum))]}
      />
    </>
  )
}
