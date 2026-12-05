import { useMemo, useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { errorMessage, resultMessage, type DeviceResult } from '../api/commandResult'
import { sendTerminal, TERMINAL_COMMANDS, validateTerminal } from '../api/terminal'
import type { MonitorVehicle } from '../../types'
import { ConfirmCommand } from './ConfirmCommand'
import { vehicleName } from './devices'

/** Comandos de terminal del menú contextual (`Command` de `2/74`, doc 41). Siempre con confirmación y resultado por equipo. */
export function TerminalCommandsDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const dev = vehicle.devIdnos[0] ?? vehicle.devices[0]?.id ?? ''
  const [id, setId] = useState(TERMINAL_COMMANDS[0]!.id)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)
  const [reply, setReply] = useState<string>('')
  const cmd = useMemo(() => TERMINAL_COMMANDS.find((c) => c.id === id)!, [id])
  const name = vehicleName(vehicle)
  const value = (k: string, f = cmd.fields.find((x) => x.key === k)) => vals[k] ?? (f?.kind === 'select' ? f.options?.[0]?.value : '') ?? ''
  const merged = () => Object.fromEntries(cmd.fields.map((f) => [f.key, value(f.key, f)]))

  const submit = () => {
    const e = validateTerminal(cmd, merged())
    setErrs(e)
    if (Object.keys(e).length === 0) setConfirm(true)
  }

  return (
    <>
      <Dialog open={open && !confirm} onClose={onClose} title={`Comandos del terminal · ${name}`} footer={<><Button variant="secondary" onClick={onClose}>Cerrar</Button><Button onClick={submit} disabled={!dev} variant={cmd.danger ? 'danger' : 'primary'}>Continuar</Button></>}>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <Select label="Comando" value={id} onChange={(e) => { setId(e.target.value); setVals({}); setErrs({}); setReply('') }} options={TERMINAL_COMMANDS.map((c) => ({ value: c.id, label: c.label }))} />
          <p className="text-sm text-muted">{cmd.effect} Se envía al equipo real: solo funciona con el equipo en línea.</p>
          {cmd.fields.map((f) =>
            f.kind === 'select' ? (
              <Select key={f.key} label={f.label} value={value(f.key, f)} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} options={f.options ?? []} />
            ) : f.kind === 'textarea' ? (
              <div key={f.key} className="flex flex-col gap-1.5">
                <label htmlFor={`tc-${f.key}`} className="text-sm font-medium">{f.label}</label>
                <textarea id={`tc-${f.key}`} rows={4} value={value(f.key, f)} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} className="w-full rounded border border-line bg-surface p-3 text-base" />
                {errs[f.key] && <p role="alert" className="text-sm text-danger">{errs[f.key]}</p>}
              </div>
            ) : (
              <Input key={f.key} label={f.label} value={value(f.key, f)} inputMode={f.kind === 'number' ? 'numeric' : undefined} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} hint={f.hint} error={errs[f.key]} />
            ),
          )}
          {reply && <pre className="max-h-40 overflow-auto rounded bg-subtle p-2 text-xs" aria-label="Respuesta del terminal">{reply}</pre>}
        </form>
      </Dialog>
      <ConfirmCommand
        open={open && confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar comando"
        vehicleName={name}
        effect={`${cmd.label}. ${cmd.effect}`}
        devices={[dev]}
        danger={cmd.danger}
        confirmLabel={cmd.label.length > 28 ? 'Enviar comando' : cmd.label}
        successMessage={`${cmd.label}: enviado a ${name}.`}
        run={async (): Promise<DeviceResult[]> => {
          try {
            const r = await sendTerminal(dev, cmd, cmd.build(merged()))
            if (r?.result !== 0) return [{ devIdno: dev, ok: false, message: resultMessage(r?.result) }]
            const rest = Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'result' && k !== 'cmsserver'))
            setReply(Object.keys(rest).length ? JSON.stringify(rest, null, 1) : '')
            return [{ devIdno: dev, ok: true, message: 'Enviado correctamente.' }]
          } catch (e) {
            return [{ devIdno: dev, ok: false, message: errorMessage(e) }]
          }
        }}
      />
    </>
  )
}
