import { useState } from 'react'
import { Select, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, callCms, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { Textarea } from '../engine/Textarea'
import { str, ticketProblem } from '../rules'
import { FormDialog } from './FormDialog'

const MAX = 240

export function TicketDialog({ rows, onClose, onDone }: { rows: Row[]; onClose: () => void; onDone: () => void }) {
  const [content, setContent] = useState('')
  const problem = ticketProblem(rows)
  const plate = str(rows[0] ?? {}, 'vehiIdno')
  return (
    <FormDialog
      title="Generar ticket"
      submitLabel={`Generar ticket de ${rows.length} ${rows.length === 1 ? 'alarma' : 'alarmas'}`}
      onClose={onClose}
      validate={() => problem ?? (content.length > MAX ? `Las observaciones admiten hasta ${MAX} caracteres.` : undefined)}
      submit={async () => {
        const guids = rows.map((r) => str(r, 'guid'))
        const exists = assertOk(await callCms<CmsEnvelope>(ACTIONS.ticketExists, undefined, { body: { guids } }))
        if (exists.message) throw new Error(exists.message)
        assertOk(await callCms(ACTIONS.ticketGenerate, undefined, { body: { guids, content: content.trim() } }))
        toast.success(`Ticket generado con ${rows.length} ${rows.length === 1 ? 'alarma' : 'alarmas'} de ${plate}.`)
        onDone()
        onClose()
      }}
    >
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
      <ul className="list-disc pl-5 text-sm">
        {rows.map((r) => (
          <li key={str(r, 'guid')}>
            {str(r, 'vehiIdno')} · {alarmLabel(r.armType)}
          </li>
        ))}
      </ul>
      <Textarea label="Observaciones (opcional)" value={content} onChange={(e) => setContent(e.target.value)} hint={`${content.length}/${MAX} caracteres`} />
    </FormDialog>
  )
}

export function TicketHandleDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [result, setResult] = useState('')
  return (
    <FormDialog
      title={`Manejar ticket ${str(row, 'id')}`}
      submitLabel="Guardar resolución"
      onClose={onClose}
      validate={() => (!result.trim() ? 'Escribe cómo se resolvió el ticket.' : result.length > MAX ? `La resolución admite hasta ${MAX} caracteres.` : undefined)}
      submit={async () => {
        assertOk(await callCms(ACTIONS.ticketHandle, undefined, { body: { id: str(row, 'id'), result: result.trim() } }))
        toast.success(`Ticket ${str(row, 'id')} de ${str(row, 'vehiIdno')} resuelto.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {str(row, 'alarmCount')} alarmas
      </p>
      <Textarea label="Resolución" value={result} onChange={(e) => setResult(e.target.value)} hint={`${result.length}/${MAX} caracteres`} />
    </FormDialog>
  )
}

export function IdentResultDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [ok, setOk] = useState('')
  const [desc, setDesc] = useState('')
  return (
    <FormDialog
      title="Marcar resultado de identificación"
      submitLabel="Guardar resultado"
      onClose={onClose}
      validate={() => (!ok ? 'Elige el resultado.' : !desc.trim() ? 'Describe el resultado.' : undefined)}
      submit={async () => {
        assertOk(
          await callCms(ACTIONS.saveAlarmHandle, undefined, {
            body: { vehiIdnos: str(row, 'guid'), condiIdno: desc.trim(), typeIdno: 636, sourceIdno: str(row, 'devIdno'), devIdnos: str(row, 'devIdno'), alarmInfo: Number(ok), handleStatus: 1 },
          }),
        )
        toast.success(`Resultado guardado: ${ok === '1' ? 'identificación correcta' : 'identificación fallida'} en ${str(row, 'vehiIdno')}.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}
      </p>
      <Select
        label="Resultado"
        value={ok}
        onChange={(e) => setOk(e.target.value)}
        options={[
          { value: '', label: 'Elige el resultado' },
          { value: '1', label: 'Identificación correcta' },
          { value: '0', label: 'Fallo de identificación' },
        ]}
      />
      <Textarea label="Descripción" value={desc} onChange={(e) => setDesc(e.target.value)} />
    </FormDialog>
  )
}
