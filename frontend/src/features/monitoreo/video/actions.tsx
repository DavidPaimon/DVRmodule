import { useState, type ReactNode } from 'react'
import { Camera, MessageSquare, Move3d, Radio, Settings2, Terminal } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import type { MonitorVehicle } from '../types'
import { CaptureDialog } from './components/CaptureDialog'
import { CommandsDialog } from './components/CommandsDialog'
import { ParamsDialog } from './components/ParamsDialog'
import { PtzDialog } from './components/PtzDialog'
import { TerminalCommandsDialog } from './components/TerminalCommandsDialog'
import { TtsDialog } from './components/TtsDialog'
import { PRIV, useCan } from './privileges'

interface DialogProps {
  vehicle: MonitorVehicle
  open: boolean
  onClose: () => void
}

function Action({ priv, label, icon, vehicle, Dialog }: { priv: number; label: string; icon: ReactNode; vehicle: MonitorVehicle; Dialog: (p: DialogProps) => ReactNode }) {
  const can = useCan(priv)
  const [open, setOpen] = useState(false)
  if (!can || vehicle.devices.length + vehicle.devIdnos.length === 0) return null
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {icon} {label}
      </Button>
      {open && <Dialog vehicle={vehicle} open onClose={() => setOpen(false)} />}
    </>
  )
}

const ic = (I: typeof Camera) => <I aria-hidden className="h-4 w-4" />

export const CaptureAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.capture} label="Captura" icon={ic(Camera)} vehicle={vehicle} Dialog={CaptureDialog} />
export const CommandsAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.control} label="Comandos" icon={ic(Terminal)} vehicle={vehicle} Dialog={CommandsDialog} />
export const TtsAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.tts} label="Mensaje" icon={ic(MessageSquare)} vehicle={vehicle} Dialog={TtsDialog} />
export const PtzAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.ptz} label="PTZ" icon={ic(Move3d)} vehicle={vehicle} Dialog={PtzDialog} />
export const ParamsAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.params} label="Parámetros" icon={ic(Settings2)} vehicle={vehicle} Dialog={ParamsDialog} />

export const TerminalAction = ({ vehicle }: { vehicle: MonitorVehicle }) => <Action priv={PRIV.params} label="Comandos del terminal" icon={<Radio aria-hidden className="h-4 w-4" />} vehicle={vehicle} Dialog={TerminalCommandsDialog} />
