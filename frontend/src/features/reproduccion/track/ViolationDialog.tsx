import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Dialog } from '../../../shared/ui/Dialog'
import { Input } from '../../../shared/ui/Input'
import { toast } from '../../../shared/ui/toastStore'
import { saveViolation } from '../api/track'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { formatServer, fromInputValue, toInputValue, toServerString } from '../lib/dates'

export const VIOLATION_TYPES: Array<{ code: number; label: string }> = [
  { code: 2, label: 'Recorrido sospechoso (posible manipulación)' }, { code: 1, label: 'Sin datos de posición' },
  { code: 3, label: 'Operación sin conexión' }, { code: 5, label: 'Exceso de velocidad' },
]

/** Informe de infracción desde el recorrido (ESCRITURA; la confirmación nombra el vehículo, la hora y si se sube). */
export function ViolationDialog({ open, vehicleId, plate, onClose }: { open: boolean; vehicleId: number; plate: string; onClose: () => void }) {
  const [time, setTime] = useState(() => toInputValue(new Date()))
  const [types, setTypes] = useState<number[]>([])
  const [times, setTimes] = useState('')
  const [confirm, setConfirm] = useState<1 | 2 | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (upload: 1 | 2) => saveViolation({ vehicleId, time: toServerString(fromInputValue(time)!), violations: types, overSpeedTimes: Number(times) || undefined, upload }),
    onSuccess: () => { toast.success(`Informe de infracción de ${plate} guardado.`); setConfirm(null); onClose() },
    onError: (e) => { setConfirm(null); toast.error(`No se guardó el informe. ${friendlyError(e)}`) },
  })
  const ask = (upload: 1 | 2) => {
    if (!fromInputValue(time)) return setErr('Indica la hora de la infracción.')
    if (types.length === 0) return setErr('Elige al menos un tipo de infracción.')
    if (types.includes(5) && !times.trim()) return setErr('Indica las veces de exceso de velocidad.')
    setErr(null)
    setConfirm(upload)
  }
  const d = fromInputValue(time)
  return (
    <>
      <Dialog open={open} onClose={onClose} title="Informe de infracción" footer={<><Button variant="secondary" onClick={() => ask(2)} disabled={save.isPending}>Guardar sin enviar</Button><Button onClick={() => ask(1)} disabled={save.isPending}>Guardar y enviar</Button></>}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">Vehículo <strong className="text-fg">{plate}</strong></p>
          <Input label="Hora de la infracción" type="datetime-local" step={1} value={time} onChange={(e) => setTime(e.target.value)} />
          <fieldset className="flex flex-col"><legend className="mb-1 text-sm font-medium">Tipo de infracción</legend>
            {VIOLATION_TYPES.map((t) => <Checkbox key={t.code} label={t.label} checked={types.includes(t.code)} onChange={(e) => setTypes(e.target.checked ? [...types, t.code] : types.filter((x) => x !== t.code))} />)}
          </fieldset>
          {types.includes(5) && <Input label="Veces de exceso de velocidad" inputMode="numeric" maxLength={2} value={times} onChange={(e) => setTimes(e.target.value.replace(/\D/g, ''))} />}
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </div>
      </Dialog>
      <ConfirmDialog open={confirm !== null} danger={false} busy={save.isPending} title="Guardar informe de infracción" confirmLabel={confirm === 1 ? 'Guardar y enviar' : 'Guardar informe'} onClose={() => setConfirm(null)} onConfirm={() => confirm && save.mutate(confirm)}>
        <p>Se registrará una infracción de <strong>{plate}</strong> del {d ? formatServer(toServerString(d), true) : ''}{confirm === 1 ? ' y se enviará a la autoridad' : ''}.</p>
      </ConfirmDialog>
    </>
  )
}
