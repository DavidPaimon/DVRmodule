import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Select } from '../../../../shared/ui/Select'
import { toast } from '../../../../shared/ui/toastStore'
import { errorMessage } from '../../data/errors'
import { fetchBlockedByAppeal, fetchPhrases, submitHandle } from '../api'
import { useAlarmConfig } from '../config'
import { alarmEngine } from '../engine'
import { buildHandlePayload, EMPTY_FORM, FALSE_REASONS, MAX_CONTENT, REPORT_OPTIONS, SIGN, TTS_OPTIONS, validateHandle, WAY_OPTIONS, type HandleForm } from '../handle'
import type { AlarmEvent } from '../types'

const MODULES = [
  { bit: SIGN.message, label: 'Enviar mensaje al terminal' },
  { bit: SIGN.handle, label: 'Registrar la atención' },
  { bit: SIGN.report, label: 'Informar el resultado' },
  { bit: SIGN.clear, label: 'Limpiar la alarma de la lista' },
  { bit: SIGN.rereport, label: 'Reinformar la alarma' },
] as const

export interface HandleDialogProps {
  events: AlarmEvent[]
  onClose: () => void
  /** Se llama tras guardar (la lista ya se actualizó). */
  onDone?: (guids: string[]) => void
}

/** Formulario de atención de alarmas. ESCRITURA: valida, pide confirmación y bloquea el doble envío. */
export function HandleDialog({ events, onClose, onDone }: HandleDialogProps) {
  const cfg = useAlarmConfig()
  const [form, setForm] = useState<HandleForm>(EMPTY_FORM)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const phrases = useQuery({ queryKey: ['alarmas', 'phrases'], queryFn: ({ signal }) => fetchPhrases(signal), staleTime: 5 * 60_000, retry: false })

  const set = (patch: Partial<HandleForm>) => {
    setError(null)
    setForm((f) => ({ ...f, ...patch }))
  }
  const toggleBit = (key: 'tts' | 'sign', bit: number, on: boolean) => set({ [key]: on ? form[key] | bit : form[key] & ~bit } as Partial<HandleForm>)
  const vehicles = new Set(events.map((e) => e.devIdno)).size

  const review = () => {
    const msg = validateHandle(form, events.length)
    if (msg) return setError(msg)
    if (cfg.accountId === null) return setError('No se pudo identificar tu usuario para registrar la atención. Vuelve a iniciar sesión.')
    setConfirming(true)
  }

  const send = async () => {
    if (sendingRef.current) return
    sendingRef.current = true
    setSending(true)
    try {
      const guids = events.map((e) => e.guid)
      const blocked = new Set(await fetchBlockedByAppeal(guids))
      const sendable = events.filter((e) => !blocked.has(e.guid))
      if (sendable.length === 0) {
        setConfirming(false)
        setError('Las alarmas elegidas tienen una apelación en curso y no se pueden atender.')
        return
      }
      const built = buildHandlePayload(form, sendable, cfg.accountId as number)
      if (built.guids.length === 0) {
        setConfirming(false)
        setError('Las alarmas elegidas no tienen hora de inicio ni de fin y no se pueden atender.')
        return
      }
      await submitHandle(built.payload)
      if ((form.sign & SIGN.clear) !== 0) alarmEngine.removeGuids(built.guids)
      else if ((form.sign & SIGN.handle) !== 0) alarmEngine.markHandled(built.guids, form.content.trim(), built.payload.HandleWay)
      const extra = blocked.size + built.skipped
      toast.success(`Atención guardada en ${built.guids.length} ${built.guids.length === 1 ? 'alarma' : 'alarmas'}${extra ? `; ${extra} no se incluyeron (apelación en curso o sin hora)` : ''}.`)
      onDone?.(built.guids)
      onClose()
    } catch (e) {
      setConfirming(false)
      setError(`No se guardó la atención: ${errorMessage(e, 'error del servidor')}. Puedes volver a intentarlo.`)
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <>
      <Dialog
        open={!confirming}
        onClose={onClose}
        title={events.length > 1 ? `Atender ${events.length} alarmas` : 'Atender alarma'}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={review}>Revisar y guardar</Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-sm font-medium">¿Qué quieres hacer?</legend>
            {MODULES.map((m) => (
              <Checkbox key={m.bit} label={m.label} checked={(form.sign & m.bit) !== 0} onChange={(e) => toggleBit('sign', m.bit, e.target.checked)} />
            ))}
          </fieldset>

          {(form.sign & (SIGN.message | SIGN.handle)) !== 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="alarm-handle-content" className="text-sm font-medium">
                  Mensaje o descripción de la atención
                </label>
                <textarea
                  id="alarm-handle-content"
                  value={form.content}
                  maxLength={MAX_CONTENT}
                  rows={3}
                  onChange={(e) => set({ content: e.target.value })}
                  className="w-full rounded border border-line bg-surface px-3 py-2 text-base text-fg"
                />
                <p className="text-sm text-muted">
                  {form.content.length}/{MAX_CONTENT} caracteres. No uses @ # , | ? &lt; &gt; \
                </p>
              </div>
              {(phrases.data?.phrases.length ?? 0) > 0 && (
                <Select
                  label="Usar una frase común"
                  value=""
                  onChange={(e) => e.target.value && set({ content: e.target.value.slice(0, MAX_CONTENT) })}
                  options={[{ value: '', label: 'Elegir frase…' }, ...(phrases.data?.phrases ?? []).map((p) => ({ value: p.content, label: p.content }))]}
                />
              )}
            </div>
          )}

          {(form.sign & SIGN.message) !== 0 && (
            <fieldset className="flex flex-col">
              <legend className="mb-1 text-sm font-medium">Cómo llega el mensaje al terminal</legend>
              {TTS_OPTIONS.map((o) => (
                <Checkbox key={o.bit} label={o.label} checked={(form.tts & o.bit) !== 0} onChange={(e) => toggleBit('tts', o.bit, e.target.checked)} />
              ))}
            </fieldset>
          )}

          {(form.sign & SIGN.handle) !== 0 && (
            <>
              <Select label="Método de atención" value={String(form.way)} onChange={(e) => set({ way: Number(e.target.value), falseReason: '' })} options={[{ value: '0', label: 'Elegir método…' }, ...WAY_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))]} />
              {form.way === 5 && <Select label="Motivo del falso positivo" value={form.falseReason} onChange={(e) => set({ falseReason: e.target.value })} options={[{ value: '', label: 'Elegir motivo…' }, ...FALSE_REASONS.map((o) => ({ value: o.value, label: o.label }))]} />}
            </>
          )}

          {(form.sign & SIGN.report) !== 0 && <Select label="Resultado del informe" value={String(form.report)} onChange={(e) => set({ report: Number(e.target.value) })} options={[{ value: '0', label: 'Elegir resultado…' }, ...REPORT_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))]} />}

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </Dialog>

      <Dialog
        open={confirming}
        onClose={() => !sending && setConfirming(false)}
        title="Confirmar atención"
        footer={
          <>
            <Button variant="secondary" disabled={sending} onClick={() => setConfirming(false)}>
              Volver al formulario
            </Button>
            <Button loading={sending} onClick={() => void send()}>
              Guardar atención
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Vas a registrar la atención de <strong>{events.length}</strong> {events.length === 1 ? 'alarma' : 'alarmas'} de <strong>{vehicles}</strong> {vehicles === 1 ? 'vehículo' : 'vehículos'}.
          {(form.sign & SIGN.message) !== 0 && ' El mensaje se enviará a los terminales.'}
          {(form.sign & SIGN.clear) !== 0 && ' Las alarmas se quitarán de la lista.'} Esta acción queda guardada en el servidor.
        </p>
      </Dialog>
    </>
  )
}
