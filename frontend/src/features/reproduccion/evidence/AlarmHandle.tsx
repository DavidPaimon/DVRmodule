import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Dialog } from '../../../shared/ui/Dialog'
import { Select } from '../../../shared/ui/Select'
import { toast } from '../../../shared/ui/toastStore'
import { useAlarmConfig } from '../../monitoreo/alarms/config'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { formatServer, toServerString } from '../lib/dates'
import {
  FALSE_REASONS, HANDLE_MODULES, HANDLE_WAYS, MAX_HANDLE_INFO, REPORT_RESULTS, TTS_FLAGS, buildHandlePayload, submitAlarmHandle, validateHandle, type HandleForm, type HandleTarget,
} from './api'

const EMPTY: HandleForm = { modules: [1], tts: [], info: '', way: null, falseReason: '', result: null }

/** Tramitar alarma (alarmHandleNew): ESCRIBE en el servidor de usuario. Confirma nombrando la alarma, el vehículo y las acciones. */
export function AlarmHandleDialog({ open, target, plate, onClose, onDone }: { open: boolean; target: HandleTarget | null; plate: string; onClose: () => void; onDone?: () => void }) {
  const cfg = useAlarmConfig()
  const [f, setF] = useState<HandleForm>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)
  const [prev, setPrev] = useState(open)
  if (open !== prev) { setPrev(open); if (open) { setF(EMPTY); setErrors({}); setConfirm(false) } }
  const set = (p: Partial<HandleForm>) => setF((x) => ({ ...x, ...p }))
  const toggle = (arr: number[], v: number, on: boolean) => (on ? [...arr, v] : arr.filter((x) => x !== v))
  const send = useMutation({
    mutationFn: () => submitAlarmHandle(buildHandlePayload(f, [target!], cfg.accountId)),
    onSuccess: () => { toast.success(`Alarma de ${plate} tramitada.`); setConfirm(false); onDone?.(); onClose() },
    onError: (e) => { setConfirm(false); toast.error(`No se tramitó la alarma. ${friendlyError(e)}`) },
  })
  const ask = () => { const e = validateHandle(f); setErrors(e); if (Object.keys(e).length === 0) setConfirm(true) }
  const labels = f.modules.map((b) => HANDLE_MODULES.find((m) => m.bit === b)?.label.toLowerCase()).filter(Boolean).join(', ')
  if (!cfg.perms.canHandle) {
    return <Dialog open={open} onClose={onClose} title="Tramitar alarma"><p className="text-sm">Tu usuario no tiene permiso para tramitar alarmas.</p></Dialog>
  }
  return (
    <>
      <Dialog open={open} onClose={onClose} title="Tramitar alarma" footer={<><Button variant="secondary" onClick={onClose} disabled={send.isPending}>Cancelar</Button><Button onClick={ask} disabled={send.isPending}>Revisar y tramitar</Button></>}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">Vehículo <strong className="text-fg">{plate}</strong> · {target?.desc} · {target ? formatServer(toServerString(new Date(target.timeMs)), true) : ''}</p>
          <fieldset className="flex flex-col"><legend className="mb-1 text-sm font-medium">¿Qué quieres hacer?</legend>
            {HANDLE_MODULES.map((m) => <Checkbox key={m.bit} label={m.label} checked={f.modules.includes(m.bit)} onChange={(e) => set({ modules: toggle(f.modules, m.bit, e.target.checked) })} />)}
            {errors.modules && <p role="alert" className="text-sm text-danger">{errors.modules}</p>}
          </fieldset>
          {f.modules.includes(0) && (
            <fieldset className="flex flex-wrap gap-x-4"><legend className="mb-1 text-sm font-medium">Tipo de mensaje al terminal</legend>
              {TTS_FLAGS.map((t) => <Checkbox key={t.value} label={t.label} checked={f.tts.includes(t.value)} onChange={(e) => set({ tts: toggle(f.tts, t.value, e.target.checked) })} />)}
            </fieldset>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="handle-info" className="text-sm font-medium">Contenido del mensaje o de la tramitación</label>
            <textarea id="handle-info" rows={4} maxLength={MAX_HANDLE_INFO} value={f.info} onChange={(e) => set({ info: e.target.value })} className="rounded border border-line bg-surface p-2 text-sm" aria-invalid={!!errors.info} />
            <span className="text-xs text-muted">{f.info.length} de {MAX_HANDLE_INFO}</span>
            {errors.info && <p role="alert" className="text-sm text-danger">{errors.info}</p>}
          </div>
          {f.modules.includes(1) && <><Select label="Forma de tramitar" value={f.way === null ? '' : String(f.way)} onChange={(e) => set({ way: e.target.value ? Number(e.target.value) : null })} options={[{ value: '', label: 'Elegir…' }, ...HANDLE_WAYS.map((w) => ({ value: String(w.value), label: w.label }))]} />{errors.way && <p role="alert" className="-mt-3 text-sm text-danger">{errors.way}</p>}</>}
          {f.modules.includes(1) && f.way === 5 && <><Select label="Motivo del falso positivo" value={f.falseReason} onChange={(e) => set({ falseReason: e.target.value })} options={[{ value: '', label: 'Elegir…' }, ...FALSE_REASONS.map((r) => ({ value: r.value, label: r.label }))]} />{errors.falseReason && <p role="alert" className="-mt-3 text-sm text-danger">{errors.falseReason}</p>}</>}
          {f.modules.includes(2) && <><Select label="Estado del informe" value={f.result === null ? '' : String(f.result)} onChange={(e) => set({ result: e.target.value ? Number(e.target.value) : null })} options={[{ value: '', label: 'Elegir…' }, ...REPORT_RESULTS.map((r) => ({ value: String(r.value), label: r.label }))]} />{errors.result && <p role="alert" className="-mt-3 text-sm text-danger">{errors.result}</p>}</>}
        </div>
      </Dialog>
      <ConfirmDialog open={confirm} danger={false} busy={send.isPending} title="Tramitar alarma" confirmLabel="Tramitar alarma" onClose={() => setConfirm(false)} onConfirm={() => send.mutate()}>
        <p>Se aplicará a <strong>1 alarma</strong> de <strong>{plate}</strong> ({target?.desc}): {labels}. Esta acción queda registrada en el servidor.</p>
      </ConfirmDialog>
    </>
  )
}
