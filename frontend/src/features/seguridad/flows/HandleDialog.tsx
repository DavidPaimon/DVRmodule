import { useState } from 'react'
import { Select, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, callCms, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { Textarea } from '../engine/Textarea'
import { FALSE_REASONS, HANDLE_WAYS, str } from '../rules'
import { errorMessage } from './errors'
import { FormDialog } from './FormDialog'

export const MAX_TEXT = 240

/** Un único mensaje de manejo para una o varias alarmas (lote). Se envían de a una, en orden. */
export function HandleDialog({ rows, onClose, onDone }: { rows: Row[]; onClose: () => void; onDone: () => void }) {
  const [pending, setPending] = useState<Row[]>(rows)
  const [way, setWay] = useState('')
  const [reason, setReason] = useState('')
  const [text, setText] = useState('')
  const [failures, setFailures] = useState<string[]>([])
  const falsePositive = way === '5'

  const validate = () => {
    if (!way) return 'Elige cómo se maneja la alarma.'
    if (falsePositive && !reason) return 'Elige el motivo del falso positivo.'
    if (!falsePositive && !text.trim()) return 'Escribe el contenido del manejo.'
    if (text.length > MAX_TEXT) return `El contenido admite hasta ${MAX_TEXT} caracteres.`
    return undefined
  }

  const submit = async () => {
    const content = falsePositive ? reason : text.trim()
    const failed: Row[] = []
    const messages: string[] = []
    for (const r of pending) {
      try {
        assertOk(
          await callCms(ACTIONS.saveAlarmHandle, undefined, {
            body: {
              vehiIdnos: str(r, 'guid'),
              condiIdno: `${way}&${content}`,
              typeIdno: str(r, 'armType'),
              sourceIdno: str(r, 'devIdno'),
              vehiColor: str(r, 'plateType'),
              devIdnos: str(r, 'devIdno'),
              handleStatus: Number(way),
            },
          }),
        )
      } catch (e) {
        failed.push(r)
        messages.push(`${str(r, 'vehiIdno')} · ${alarmLabel(r.armType)}: ${errorMessage(e)}`)
      }
    }
    const ok = pending.length - failed.length
    if (ok > 0) {
      toast.success(ok === 1 ? `Alarma manejada: ${alarmLabel(pending[0]?.armType)} de ${str(pending[0] ?? {}, 'vehiIdno')}.` : `Se manejaron ${ok} alarmas.`)
      onDone()
    }
    if (failed.length === 0) {
      onClose()
      return
    }
    setPending(failed)
    setFailures(messages)
    throw new Error('Algunas alarmas no se pudieron manejar. Revisa la lista y reintenta.')
  }

  const single = pending.length === 1 ? pending[0] : undefined
  return (
    <FormDialog
      title={rows.length > 1 ? `Manejar ${rows.length} alarmas` : 'Manejar alarma'}
      submitLabel={failures.length ? `Reintentar ${pending.length} fallidas` : rows.length > 1 ? `Manejar ${pending.length} alarmas` : 'Manejar alarma'}
      onClose={onClose}
      validate={validate}
      submit={submit}
    >
      {single && (
        <p className="text-sm text-muted">
          {str(single, 'vehiIdno')} · {alarmLabel(single.armType)}
        </p>
      )}
      <Select label="Cómo se maneja" value={way} onChange={(e) => setWay(e.target.value)} options={[{ value: '', label: 'Elige una opción' }, ...HANDLE_WAYS]} />
      {falsePositive ? (
        <Select label="Motivo del falso positivo" value={reason} onChange={(e) => setReason(e.target.value)} options={[{ value: '', label: 'Elige un motivo' }, ...FALSE_REASONS]} />
      ) : (
        <Textarea label="Contenido del manejo" value={text} maxLength={MAX_TEXT + 20} onChange={(e) => setText(e.target.value)} hint={`${text.length}/${MAX_TEXT} caracteres`} />
      )}
      {failures.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-danger" aria-label="Alarmas que fallaron">
          {failures.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
    </FormDialog>
  )
}
