import { useState } from 'react'
import { Select, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, callCms, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { Textarea } from '../engine/Textarea'
import { str } from '../rules'
import { FormDialog } from './FormDialog'

const MAX = 240

/** Crear una apelación (o reenviar una devuelta por el auditor). */
export function AppealDialog({ row, edit, onClose, onDone }: { row: Row; edit?: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  return (
    <FormDialog
      title={edit ? 'Corregir apelación' : 'Apelar alarma'}
      submitLabel={edit ? 'Reenviar apelación' : 'Enviar apelación'}
      onClose={onClose}
      validate={() => (!reason.trim() ? 'Explica por qué apelas la alarma.' : reason.length > MAX ? `El motivo admite hasta ${MAX} caracteres.` : undefined)}
      submit={async () => {
        assertOk(await callCms(ACTIONS.appealSave, undefined, { body: edit ? { id: str(row, 'id'), reason: reason.trim() } : { guid: str(row, 'guid'), reason: reason.trim() } }))
        toast.success(`Apelación ${edit ? 'reenviada' : 'enviada'}: ${alarmLabel(row.armType)} de ${str(row, 'vehiIdno')}.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}. Solo se puede apelar dentro de las 48 horas posteriores a la alarma.
      </p>
      <Textarea label="Motivo de la apelación" value={reason} onChange={(e) => setReason(e.target.value)} hint={`${reason.length}/${MAX} caracteres`} />
    </FormDialog>
  )
}

const DECISIONS = [
  { value: '', label: 'Elige una decisión' },
  { value: '4', label: 'Aprobar la apelación' },
  { value: '1', label: 'Devolver al apelante para corregir' },
  { value: '3', label: 'Rechazar definitivamente' },
]

export function AuditDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [decision, setDecision] = useState('')
  const [comment, setComment] = useState('')
  return (
    <FormDialog
      title="Revisar apelación"
      submitLabel="Guardar decisión"
      danger={decision === '3'}
      onClose={onClose}
      validate={() => {
        if (!decision) return 'Elige una decisión.'
        if (decision !== '4' && !comment.trim()) return 'Explica el motivo de la decisión.'
        if (comment.length > MAX) return `El comentario admite hasta ${MAX} caracteres.`
        return undefined
      }}
      submit={async () => {
        assertOk(await callCms(ACTIONS.appealAudit, undefined, { body: { id: str(row, 'id'), result: Number(decision), comment: comment.trim() } }))
        toast.success(`Decisión guardada: ${DECISIONS.find((d) => d.value === decision)?.label.toLowerCase()}.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}
      </p>
      <Select label="Decisión" value={decision} onChange={(e) => setDecision(e.target.value)} options={DECISIONS} />
      <Textarea label={decision === '4' ? 'Comentario (opcional)' : 'Comentario para el apelante'} value={comment} onChange={(e) => setComment(e.target.value)} hint={`${comment.length}/${MAX} caracteres`} />
    </FormDialog>
  )
}
