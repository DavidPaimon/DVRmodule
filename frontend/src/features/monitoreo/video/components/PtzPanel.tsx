import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Lightbulb, Minus, Plus, Repeat, Square, Wind } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { toast } from '../../../../shared/ui/toastStore'
import { DEFAULT_COLOR, PTZ, sendPtz, setVideoColor, type VideoColor } from '../api/device'
import { toDeviceResult, type DeviceResult } from '../api/commandResult'
import type { MonitorVehicle } from '../../types'
import { ConfirmCommand } from './ConfirmCommand'
import { vehicleName } from './devices'

interface Props {
  vehicle: MonitorVehicle
  devIdno: string
  /** Índice de canal desde 0. */
  channel: number
  channelLabel: string
  /** El canal está reproduciendo (el CMS solo permite PTZ/color con la imagen enfocada en vivo). */
  playing: boolean
}

const cls = 'inline-flex h-11 min-w-11 items-center justify-center rounded border border-line bg-surface text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50 select-none touch-none'

/** Botón de movimiento: envía el comando al pulsar y `Parar (19)` al soltar (comportamiento de CMSV6). */
function HoldButton({ label, icon, command, send, disabled }: { label: string; icon: ReactNode; command: number; send: (c: number) => void; disabled: boolean }) {
  const held = useRef(false)
  const down = () => {
    if (held.current || disabled) return
    held.current = true
    send(command)
  }
  const up = () => {
    if (!held.current) return
    held.current = false
    send(PTZ.stop)
  }
  useEffect(() => () => up(), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cls}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        down()
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          down()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') up()
      }}
    >
      {icon}
    </button>
  )
}

type Pending = null | { kind: 'arm' } | { kind: 'preset'; command: 22 | 23 } | { kind: 'color' }

export function PtzPanel({ vehicle, devIdno, channel, channelLabel, playing }: Props) {
  const [armed, setArmed] = useState(false)
  const [pending, setPending] = useState<Pending>(null)
  const [speed, setSpeed] = useState(60)
  const [preset, setPreset] = useState('1')
  const [light, setLight] = useState(false)
  const [wiper, setWiper] = useState(false)
  const [color, setColor] = useState<VideoColor>(DEFAULT_COLOR)
  const name = vehicleName(vehicle)

  useEffect(() => setArmed(false), [devIdno, channel])
  const enabled = armed && playing
  const presetNum = /^\d{1,3}$/.test(preset) && Number(preset) <= 255 ? Number(preset) : null

  const send = async (command: number, param?: number): Promise<boolean> => {
    const r = await toDeviceResult(devIdno, () => sendPtz({ devIdno, chn: channel, command, speed, param }))
    if (!r.ok) toast.error(r.message)
    return r.ok
  }
  const toggle = async (on: number, off: number, cur: boolean, set: (v: boolean) => void) => {
    if (await send(cur ? off : on)) set(!cur)
  }

  const dirs: Array<[string, ReactNode, number]> = [
    ['Arriba a la izquierda', <ArrowUpLeft key="a" className="h-5 w-5" />, PTZ.upLeft],
    ['Arriba', <ArrowUp key="b" className="h-5 w-5" />, PTZ.up],
    ['Arriba a la derecha', <ArrowUpRight key="c" className="h-5 w-5" />, PTZ.upRight],
    ['Izquierda', <ArrowLeft key="d" className="h-5 w-5" />, PTZ.left],
    ['', null, -1],
    ['Derecha', <ArrowRight key="f" className="h-5 w-5" />, PTZ.right],
    ['Abajo a la izquierda', <ArrowDownLeft key="g" className="h-5 w-5" />, PTZ.downLeft],
    ['Abajo', <ArrowDown key="h" className="h-5 w-5" />, PTZ.down],
    ['Abajo a la derecha', <ArrowDownRight key="i" className="h-5 w-5" />, PTZ.downRight],
  ]
  const pairs: Array<[string, number, string, number]> = [
    ['Alejar zoom', PTZ.zoomOut, 'Acercar zoom', PTZ.zoomIn],
    ['Cerrar apertura', PTZ.irisClose, 'Abrir apertura', PTZ.irisOpen],
    ['Enfocar cerca', PTZ.focusNear, 'Enfocar lejos', PTZ.focusFar],
  ]

  const runColor = async (): Promise<DeviceResult[]> => [await toDeviceResult(devIdno, () => setVideoColor(devIdno, channel, color), 'Color aplicado.')]
  const slider = (k: keyof VideoColor, label: string, min: number, max: number) => (
    <div key={k} className="grid grid-cols-[6rem_1fr_4.5rem] items-center gap-2">
      <label htmlFor={`col-${k}`} className="text-sm">{label}</label>
      <input id={`col-${k}`} type="range" min={min} max={max} value={color[k]} className="h-11 w-full" onChange={(e) => setColor({ ...color, [k]: Number(e.target.value) })} />
      <input
        aria-label={`${label} (valor)`}
        type="number"
        min={min}
        max={max}
        value={color[k]}
        className="min-h-touch w-full rounded border border-line bg-surface px-2 text-base"
        onChange={(e) => {
          const n = e.target.value === '' ? (min <= 0 && max <= 127 ? 0 : 128) : Math.min(max, Math.max(min, Number(e.target.value)))
          setColor({ ...color, [k]: n })
        }}
      />
    </div>
  )

  return (
    <section aria-label={`Control de cámara ${channelLabel}`} className="flex flex-col gap-4">
      {!playing && <p className="text-sm text-muted">Abre el video de este canal para mover la cámara o ajustar el color.</p>}
      {playing && !armed && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted">Mover la cámara actúa sobre el equipo real. Actívalo una vez para este canal.</p>
          <Button onClick={() => setPending({ kind: 'arm' })}>Activar control de cámara</Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div role="group" aria-label="Dirección" className="grid w-fit grid-cols-3 gap-1.5">
            {dirs.map(([label, icon, cmd], i) =>
              cmd < 0 ? (
                <button key={i} type="button" aria-label="Crucero automático" title="Crucero automático" disabled={!enabled} className={cls} onClick={() => send(PTZ.cruise)}>
                  <Repeat className="h-5 w-5" />
                </button>
              ) : (
                <HoldButton key={i} label={label} icon={icon} command={cmd} send={(c) => void send(c)} disabled={!enabled} />
              ),
            )}
          </div>
          <Button variant="secondary" disabled={!enabled} onClick={() => void send(PTZ.stop)}>
            <Square aria-hidden className="h-4 w-4" /> Parar movimiento
          </Button>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ptz-speed" className="text-sm font-medium">Velocidad: {speed}</label>
            <input id="ptz-speed" type="range" min={0} max={255} value={speed} className="h-11 w-full" onChange={(e) => setSpeed(Number(e.target.value))} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {pairs.map(([l1, c1, l2, c2]) => (
            <div key={c1} className="flex gap-1.5">
              <HoldButton label={l1} icon={<Minus className="h-5 w-5" />} command={c1} send={(c) => void send(c)} disabled={!enabled} />
              <HoldButton label={l2} icon={<Plus className="h-5 w-5" />} command={c2} send={(c) => void send(c)} disabled={!enabled} />
              <span className="self-center text-sm text-muted">{l1.split(' ')[0]}</span>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!enabled} aria-pressed={light} onClick={() => toggle(PTZ.lightOn, PTZ.lightOff, light, setLight)}>
              <Lightbulb aria-hidden className="h-4 w-4" /> {light ? 'Apagar luz' : 'Encender luz'}
            </Button>
            <Button variant="secondary" disabled={!enabled} aria-pressed={wiper} onClick={() => toggle(PTZ.wiperOn, PTZ.wiperOff, wiper, setWiper)}>
              <Wind aria-hidden className="h-4 w-4" /> {wiper ? 'Apagar limpiaparabrisas' : 'Encender limpiaparabrisas'}
            </Button>
          </div>
        </div>
      </div>

      <details className="rounded border border-line p-3">
        <summary className="min-h-touch cursor-pointer py-2 text-sm font-medium">Más opciones: puntos preestablecidos y color</summary>
        <div className="mt-3 flex flex-col gap-5">
          <div className="flex flex-wrap items-end gap-2">
            <Input label="Número de punto (0 a 255)" inputMode="numeric" value={preset} onChange={(e) => setPreset(e.target.value)} error={presetNum === null ? 'Escribe un número de 0 a 255.' : undefined} className="w-48" />
            <Button variant="secondary" disabled={!enabled || presetNum === null} onClick={() => void send(PTZ.presetCall, presetNum ?? 0)}>Ir al punto</Button>
            <Button variant="secondary" disabled={!enabled || presetNum === null} onClick={() => setPending({ kind: 'preset', command: 22 })}>Guardar punto</Button>
            <Button variant="secondary" disabled={!enabled || presetNum === null} onClick={() => setPending({ kind: 'preset', command: 23 })}>Borrar punto</Button>
          </div>
          <div className="flex flex-col gap-2">
            {slider('brightness', 'Brillo', 0, 255)}
            {slider('contrast', 'Contraste', -127, 127)}
            {slider('hue', 'Matiz', -127, 127)}
            {slider('saturation', 'Saturación', 0, 255)}
            {slider('exposure', 'Exposición', 0, 255)}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setColor(DEFAULT_COLOR)}>Restablecer valores</Button>
              <Button disabled={!playing} onClick={() => setPending({ kind: 'color' })}>Aplicar color</Button>
            </div>
          </div>
        </div>
      </details>

      {pending?.kind === 'arm' && (
        <ConfirmCommand
          open
          onClose={() => setPending(null)}
          title="Activar control de cámara"
          vehicleName={name}
          effect={`Podrás mover, hacer zoom y encender la luz de ${channelLabel}. Cada orden se envía al equipo en el momento.`}
          devices={[devIdno]}
          confirmLabel="Activar control"
          successMessage="Control de cámara activado."
          closeOnSuccess
          run={async () => {
            setArmed(true)
            return [{ devIdno, ok: true, message: 'Control activado.' }]
          }}
        />
      )}
      {pending?.kind === 'preset' && (
        <ConfirmCommand
          open
          onClose={() => setPending(null)}
          title={pending.command === 22 ? 'Guardar punto preestablecido' : 'Borrar punto preestablecido'}
          vehicleName={name}
          effect={pending.command === 22 ? `Guarda la posición actual de ${channelLabel} como punto ${presetNum}.` : `Borra el punto ${presetNum} de ${channelLabel}.`}
          devices={[devIdno]}
          danger={pending.command === 23}
          confirmLabel={pending.command === 22 ? 'Guardar punto' : 'Borrar punto'}
          successMessage={pending.command === 22 ? 'Punto guardado.' : 'Punto borrado.'}
          closeOnSuccess
          run={async () => [await toDeviceResult(devIdno, () => sendPtz({ devIdno, chn: channel, command: pending.command, speed, param: presetNum ?? 0 }))]}
        />
      )}
      {pending?.kind === 'color' && (
        <ConfirmCommand
          open
          onClose={() => setPending(null)}
          title="Aplicar color de video"
          vehicleName={name}
          effect={`Cambia brillo ${color.brightness}, contraste ${color.contrast}, matiz ${color.hue}, saturación ${color.saturation} y exposición ${color.exposure} en ${channelLabel}.`}
          devices={[devIdno]}
          confirmLabel="Aplicar color"
          successMessage="Color aplicado."
          closeOnSuccess
          run={runColor}
        />
      )}
    </section>
  )
}
