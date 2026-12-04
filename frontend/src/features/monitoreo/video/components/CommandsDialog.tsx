import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { PasswordInput } from '../../../../shared/ui/PasswordInput'
import { Select } from '../../../../shared/ui/Select'
import { useAuth } from '../../../auth/store'
import { sendControl, setGpsInterval } from '../api/device'
import { toDeviceResult } from '../api/commandResult'
import type { MonitorVehicle } from '../../types'
import { CTRL_OPTIONS, ctrlTypeValue } from '../constants'
import { ConfirmCommand } from './ConfirmCommand'
import { channelCount, channelLabel, vehicleName } from './devices'

type Step = null | 'cmd' | 'gps'

export function CommandsDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const account = useAuth((s) => s.me?.account ?? '')
  const devices = vehicle.devIdnos.length ? vehicle.devIdnos : vehicle.devices.map((d) => d.id)
  const [dev, setDev] = useState(devices[0] ?? '')
  const [ctrl, setCtrl] = useState(String(CTRL_OPTIONS[0]!.id))
  const [extra, setExtra] = useState('0')
  const [pwd, setPwd] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [secs, setSecs] = useState('60')
  const [step, setStep] = useState<Step>(null)
  const opt = CTRL_OPTIONS.find((o) => String(o.id) === ctrl) ?? CTRL_OPTIONS[0]!
  const name = vehicleName(vehicle)
  const secsNum = /^\d{1,4}$/.test(secs) ? Number(secs) : NaN
  const secsOk = secsNum >= 0 && secsNum <= 3600
  const channels = Math.max(1, channelCount(vehicle))
  const extraLabel = opt.id === 14 ? ['Disco 1', 'Disco 2'][Number(extra)] ?? '' : opt.id === 9 || opt.id === 10 ? channelLabel(vehicle, Number(extra)) : ''
  const close = () => {
    setPwd('')
    setStep(null)
    onClose()
  }

  const submitCmd = () => {
    if (!pwd) return setPwdError('Escribe tu contraseña para autorizar el comando.')
    setPwdError('')
    setStep('cmd')
  }

  return (
    <>
      <Dialog open={open && step === null} onClose={close} title={`Comandos · ${name}`} footer={<Button variant="secondary" onClick={close}>Cerrar</Button>}>
        <div className="flex flex-col gap-6">
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submitCmd() }}>
            <h3 className="text-sm font-semibold">Control del vehículo</h3>
            {devices.length > 1 && <Select label="Equipo" value={dev} onChange={(e) => setDev(e.target.value)} options={devices.map((d) => ({ value: d, label: d }))} />}
            <Select label="Comando" value={ctrl} onChange={(e) => { setCtrl(e.target.value); setExtra('0') }} options={CTRL_OPTIONS.map((o) => ({ value: String(o.id), label: o.label }))} />
            <p className="text-sm text-muted">{opt.effect} No todos los equipos admiten todos los comandos.</p>
            {(opt.id === 9 || opt.id === 10) && <Select label="Canal" value={extra} onChange={(e) => setExtra(e.target.value)} options={Array.from({ length: channels }, (_, i) => ({ value: String(i), label: channelLabel(vehicle, i) }))} />}
            {opt.id === 14 && <Select label="Disco" value={extra} onChange={(e) => setExtra(e.target.value)} options={[{ value: '0', label: 'Disco 1' }, { value: '1', label: 'Disco 2' }]} />}
            <PasswordInput label="Tu contraseña" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} error={pwdError || undefined} hint="Se pide de nuevo para autorizar el comando. No se guarda." />
            <div><Button type="submit" variant={opt.danger ? 'danger' : 'primary'} disabled={!dev}>Enviar comando</Button></div>
          </form>

          <form className="flex flex-col gap-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (secsOk) setStep('gps') }}>
            <h3 className="text-sm font-semibold">Intervalo de reporte GPS</h3>
            <Input label="Segundos entre reportes" inputMode="numeric" value={secs} onChange={(e) => setSecs(e.target.value)} hint="De 0 a 3600. Con 0 el equipo no envía posición." error={secsOk ? undefined : 'Escribe un número entre 0 y 3600.'} />
            <div><Button type="submit" variant="secondary" disabled={!secsOk || !dev}>Configurar intervalo</Button></div>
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
          const r = await toDeviceResult(dev, () => sendControl(dev, ctrlTypeValue(opt.id, Number(extra)), account, pwd))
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
        devices={[dev]}
        danger={secsNum === 0}
        confirmLabel="Configurar intervalo"
        successMessage={`Intervalo de ${secsNum} s configurado.`}
        run={async () => [await toDeviceResult(dev, () => setGpsInterval(dev, secsNum))]}
      />
    </>
  )
}
