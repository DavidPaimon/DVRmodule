import { useEffect, useState } from 'react'
import { Select, Skeleton, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, call, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { FileField } from '../engine/FileField'
import { Textarea } from '../engine/Textarea'
import { str, ticketProblem } from '../rules'
import { TICKET_IMAGES, checkFile, uploadFile } from '../upload'
import { FormDialog } from './FormDialog'
import { fromAlarm, fromRelation, MAX_CONTENT, PUNISHMENTS, ticketBody, type TicketItem } from './ticketModel'

function Items({ items, onChange }: { items: TicketItem[]; onChange: (n: TicketItem[]) => void }) {
  const set = (i: number, patch: Partial<TicketItem>) => onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  return (
    <ul aria-label="Alarmas del ticket" className="flex flex-col divide-y divide-line">
      {items.map((it, i) => (
        <li key={`${it.guid}-${i}`} className="flex flex-col gap-2 py-3">
          <p className="text-sm font-medium">{it.label}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Tipo de sanción" value={it.handleType} onChange={(e) => set(i, { handleType: e.target.value })} options={PUNISHMENTS} />
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Contenido de la sanción
              <input className="min-h-touch rounded border border-line bg-surface px-3 text-base font-normal" maxLength={MAX_CONTENT} value={it.hangleContent} onChange={(e) => set(i, { hangleContent: e.target.value })} />
            </label>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Generar un ticket con alarmas de una sola placa (o corregir uno existente si recibe `ticketId`). */
export function TicketDialog({ rows, ticketId, onClose, onDone }: { rows: Row[]; ticketId?: string; onClose: () => void; onDone: () => void }) {
  const edit = !!ticketId
  const problem = edit ? undefined : ticketProblem(rows)
  const [items, setItems] = useState<TicketItem[]>(() => (edit ? [] : rows.map(fromAlarm)))
  const [loading, setLoading] = useState(edit)
  const [loadError, setLoadError] = useState<string>()

  useEffect(() => {
    if (!ticketId) return
    let alive = true
    call<CmsEnvelope & { infos?: Row[] }>(ACTIONS.ticketRelation, undefined, { query: { tickteId: ticketId, toMap: 2 } })
      .then((d) => {
        assertOk(d)
        if (alive) setItems((d.infos ?? []).map((r) => fromRelation(r, ticketId)))
      })
      .catch(() => alive && setLoadError('No se pudieron cargar las alarmas del ticket.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [ticketId])

  const plate = str(rows[0] ?? {}, 'vehiIdno')
  return (
    <FormDialog
      title={edit ? `Corregir ticket ${ticketId}` : 'Generar ticket'}
      submitLabel={edit ? 'Guardar cambios del ticket' : `Generar ticket de ${items.length} ${items.length === 1 ? 'alarma' : 'alarmas'}`}
      onClose={onClose}
      validate={() => problem ?? (loadError ? loadError : items.length === 0 ? 'No hay alarmas para el ticket.' : undefined)}
      submit={async () => {
        assertOk(await call<CmsEnvelope>(ACTIONS.ticketGenerate, undefined, { body: ticketBody(items) }))
        toast.success(edit ? `Ticket ${ticketId} actualizado.` : `Ticket generado con ${items.length} ${items.length === 1 ? 'alarma' : 'alarmas'} de ${plate}.`)
        onDone()
        onClose()
      }}
    >
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
      {loadError && (
        <p role="alert" className="text-sm text-danger">
          {loadError}
        </p>
      )}
      {loading ? <Skeleton className="h-24 w-full" /> : <Items items={items} onChange={setItems} />}
    </FormDialog>
  )
}

/** Manejar un ticket: comprobantes (1 a 6 imágenes) y guardado. */
export function TicketHandleDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const [files, setFiles] = useState<File[]>([])
  const id = str(row, 'id')
  return (
    <FormDialog
      title={`Manejar ticket ${id}`}
      submitLabel="Guardar comprobantes"
      onClose={onClose}
      validate={() => {
        if (files.length === 0) return 'Sube al menos una imagen del comprobante.'
        for (const f of files) {
          const p = checkFile(f, TICKET_IMAGES)
          if (p) return p
        }
        return undefined
      }}
      submit={async () => {
        const names: string[] = []
        for (const f of files) {
          const res = await uploadFile(ACTIONS.uploadTicketImg, 'upload', f, { path: 'ticket', fileName: 'ticket' })
          names.push(String(res.name ?? ''))
        }
        assertOk(await call<CmsEnvelope>(ACTIONS.ticketHandleUpload, undefined, { query: { id }, body: { id, certUrl: names.join(',') } }))
        toast.success(`Ticket ${id} de ${str(row, 'vehiIdno')} resuelto con ${names.length} ${names.length === 1 ? 'comprobante' : 'comprobantes'}.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {str(row, 'alarmCount')} alarmas
      </p>
      <FileField label="Comprobante del manejo" rule={TICKET_IMAGES} files={files} onChange={setFiles} required />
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
          await call(ACTIONS.saveAlarmHandle, undefined, {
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
