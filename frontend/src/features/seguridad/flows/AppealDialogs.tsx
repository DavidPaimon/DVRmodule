import { useState } from 'react'
import { Select, Skeleton, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, call, errorText, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { FileField } from '../engine/FileField'
import { Textarea } from '../engine/Textarea'
import { num, str } from '../rules'
import { toDate, toServerString } from '../../../shared/lib/datetime'
import { APPEAL_FILES, checkFile, uploadFile } from '../upload'
import { FormDialog } from './FormDialog'
import { auditBody, useAppeal, type AppealData } from './appealModel'

export const MAX_APPEAL = 512

export interface AppealContext {
  /** Filtros aplicados en la lista (el CMS los reenvía al guardar). */
  begintime?: string
  endtime?: string
  type?: string
}

const dateText = (v: unknown) => (toDate(v) ? toServerString(toDate(v) as Date) : '')

/** Sube los adjuntos y devuelve los campos `file_path{n}{i}` / `file_name{n}{i}` que espera el CMS. */
async function uploadAppealFiles(files: File[], round: 1 | 2): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const [i, f] of files.entries()) {
    const res = await uploadFile(ACTIONS.uploadAttach, 'upload', f, { folderName: 'alarmAppeal' })
    out[`file_path${round}${i + 1}`] = String(res.filePath ?? '')
    out[`file_name${round}${i + 1}`] = f.name
  }
  return out
}

function filesProblem(files: File[]): string | undefined {
  if (files.length === 0) return 'El adjunto no puede estar vacío: sube al menos un archivo.'
  for (const f of files) {
    const p = checkFile(f, APPEAL_FILES)
    if (p) return p
  }
  return undefined
}

function descProblem(text: string): string | undefined {
  if (!text.trim()) return 'Explica por qué apelas la alarma.'
  if (text.length > MAX_APPEAL) return `La descripción admite hasta ${MAX_APPEAL} caracteres.`
  return undefined
}

/** Primera apelación de una alarma sin procesar (descripción + 1 a 3 adjuntos). */
export function AppealDialog({ row, ctx, onClose, onDone }: { row: Row; ctx: AppealContext; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  return (
    <FormDialog
      title="Apelar alarma"
      submitLabel="Enviar apelación"
      onClose={onClose}
      validate={() => descProblem(text) ?? filesProblem(files)}
      submit={async () => {
        const exists = assertOk(await call<CmsEnvelope & { data?: unknown[] }>(ACTIONS.appealByGuid, { guid: str(row, 'guid') }))
        if ((exists.data ?? []).length > 0) throw new Error('Ya existe una apelación para esta alarma.')
        const uploaded = await uploadAppealFiles(files, 1)
        const body = {
          appealDescribe1: text.trim(),
          guid: str(row, 'guid'),
          ...uploaded,
          appeal_num: 1,
          approval_status: 2,
          type: ctx.type ?? '',
          beginTime: ctx.begintime ?? '',
          endTime: ctx.endtime ?? '',
          vehiId: row.vehiId,
          devIdno: row.devIdno,
          armTimeStart: dateText(row.armTimeStart),
          armTimeEnd: dateText(row.armTimeEnd),
          armType: row.armType,
          armInfo: row.armInfo,
          param1: row.param1,
          param2: row.param2,
          param3: row.param3,
          param4: row.param4,
          armDesc: row.armDesc,
          statusStart: row.statusStart,
          statusEnd: row.statusEnd,
          imgInfo: row.imgInfo,
          handleStatus: row.handleStatus,
          handleInfo: row.handleInfo,
          armTimeStartI: 0,
          armCreateTime: dateText(row.createTime),
          recId: row.recId,
          picId: row.picId,
          endPosition: row.oldEndPosition,
          startPosition: row.oldStartPosition,
        }
        assertOk(await call<CmsEnvelope>(ACTIONS.appealMerge, undefined, { body }))
        toast.success(`Apelación enviada: ${alarmLabel(row.armType)} de ${str(row, 'vehiIdno')}. Queda pendiente de revisión.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}. Solo se puede apelar dentro de las 48 horas posteriores a la alarma.
      </p>
      <Textarea label="Descripción de la apelación" value={text} onChange={(e) => setText(e.target.value)} hint={`${text.length}/${MAX_APPEAL} caracteres`} />
      <FileField label="Adjuntos" rule={APPEAL_FILES} files={files} onChange={setFiles} required />
    </FormDialog>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  )
}

const attachments = (d: AppealData, round: 1 | 2): string[] => [1, 2, 3].map((i) => str(d, `fileName${round}${i}`)).filter(Boolean)

/** Resumen de una apelación: quién apeló y qué, y lo resuelto en cada revisión. */
export function AppealSummary({ data }: { data: AppealData }) {
  const first = num(data, 'approvalNum') ?? 0
  const rows: Array<[string, string]> = [
    ['Apelante', str(data, 'appealUserId1Name')],
    ['Fecha de la apelación', str(data, 'appealTime1')],
    ['Descripción', str(data, 'appealDescribe1')],
    ['Adjuntos', attachments(data, 1).join(', ')],
  ]
  return (
    <div className="flex flex-col gap-3">
      <Block title="Primera apelación">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="min-w-0 break-words">{v || '—'}</dd>
            </div>
          ))}
        </dl>
      </Block>
      {first > 0 && (
        <Block title="Primera revisión">
          <p className="text-sm">
            {str(data, 'approvalStatus1Str') || '—'} · {str(data, 'approvalUserId1Name') || '—'} · {str(data, 'approvalTime1') || '—'}
          </p>
          <p className="break-words text-sm text-muted">{str(data, 'approvalDescribe1') || 'Sin comentario.'}</p>
        </Block>
      )}
      {(num(data, 'appealNum') ?? 0) > 1 && (
        <Block title="Segunda apelación">
          <p className="break-words text-sm">{str(data, 'appealDescribe2') || '—'}</p>
          <p className="text-sm text-muted">Adjuntos: {attachments(data, 2).join(', ') || '—'}</p>
        </Block>
      )}
      {first > 1 && (
        <Block title="Segunda revisión">
          <p className="text-sm">
            {str(data, 'approvalStatus2Str') || '—'} · {str(data, 'approvalUserId2Name') || '—'} · {str(data, 'approvalTime2') || '—'}
          </p>
          <p className="break-words text-sm text-muted">{str(data, 'approvalDescribe2') || 'Sin comentario.'}</p>
        </Block>
      )}
    </div>
  )
}

function Loading({ id, children }: { id: string; children: (d: AppealData) => React.ReactNode }) {
  const q = useAppeal(id)
  if (q.isPending) return <Skeleton className="h-24 w-full" />
  if (q.isError) return <p role="alert" className="text-sm text-danger">{errorText(q.error).message}</p>
  return <>{children(q.data)}</>
}

/** Detalle de solo lectura para el panel de la lista. */
export function AppealInfo({ row }: { row: Row }) {
  const id = str(row, 'id')
  if (!id) return null
  return <Loading id={id}>{(d) => <AppealSummary data={d} />}</Loading>
}

/** Segunda apelación: solo cuando la primera revisión no se aprobó (estado 1). */
export function SecondAppealDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const id = str(row, 'id')
  const q = useAppeal(id)
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  return (
    <FormDialog
      title="Segunda apelación"
      submitLabel="Enviar segunda apelación"
      onClose={onClose}
      validate={() => {
        if (q.data && q.data.approvalStatus !== 1) return 'La apelación ya cambió de estado; solo se corrige cuando fue devuelta en la primera revisión.'
        return descProblem(text) ?? filesProblem(files)
      }}
      submit={async () => {
        const fresh = (assertOk(await call<CmsEnvelope & { data?: AppealData }>(ACTIONS.appealById, { id })).data ?? {}) as AppealData
        if (fresh.approvalStatus !== 1) throw new Error('La apelación ya cambió de estado; solo se corrige cuando fue devuelta en la primera revisión.')
        const uploaded = await uploadAppealFiles(files, 2)
        assertOk(await call<CmsEnvelope>(ACTIONS.appealSecond, undefined, { body: { id: fresh.id ?? id, ...uploaded, appealDescribe2: text.trim() } }))
        toast.success(`Segunda apelación enviada: ${alarmLabel(row.armType)} de ${str(row, 'vehiIdno')}.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}
      </p>
      {q.data && <AppealSummary data={q.data} />}
      <Textarea label="Descripción de la segunda apelación" value={text} onChange={(e) => setText(e.target.value)} hint={`${text.length}/${MAX_APPEAL} caracteres`} />
      <FileField label="Adjuntos" rule={APPEAL_FILES} files={files} onChange={setFiles} required />
    </FormDialog>
  )
}

const DECISIONS = [
  { value: '', label: 'Elige una decisión' },
  { value: 'pass', label: 'Aprobar la apelación' },
  { value: 'fail', label: 'No aprobar' },
]

export function AuditDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const id = str(row, 'id')
  const q = useAppeal(id)
  const [decision, setDecision] = useState('')
  const [comment, setComment] = useState('')
  const round = num(q.data ?? {}, 'approvalNum') ?? 0
  return (
    <FormDialog
      title={round === 0 ? 'Primera revisión de la apelación' : 'Segunda revisión de la apelación'}
      submitLabel="Guardar decisión"
      danger={decision === 'fail'}
      onClose={onClose}
      validate={() => {
        if (!q.data) return 'Espera a que cargue la apelación.'
        if (![2, 5].includes(num(q.data, 'approvalStatus') ?? 0) || round > 1) return 'Esta apelación ya fue revisada.'
        if (!decision) return 'Elige una decisión.'
        if (decision === 'fail' && !comment.trim()) return 'La descripción de la revisión no puede estar vacía.'
        if (comment.length > MAX_APPEAL) return `El comentario admite hasta ${MAX_APPEAL} caracteres.`
        return undefined
      }}
      submit={async () => {
        const fresh = (assertOk(await call<CmsEnvelope & { data?: AppealData }>(ACTIONS.appealById, { id })).data ?? {}) as AppealData
        if (![2, 5].includes(fresh.approvalStatus ?? 0)) throw new Error('Esta apelación ya fue revisada por otra persona.')
        const pass = decision === 'pass'
        assertOk(await call<CmsEnvelope>(ACTIONS.appealAudit, undefined, { body: auditBody(fresh.id ?? id, fresh.approvalNum ?? 0, pass, comment.trim()) }))
        toast.success(pass ? 'Apelación aprobada.' : 'Apelación no aprobada: se notificó al apelante.')
        onDone()
        onClose()
      }}
    >
      <p className="text-sm text-muted">
        {str(row, 'vehiIdno')} · {alarmLabel(row.armType)}
      </p>
      {q.isPending ? <Skeleton className="h-24 w-full" /> : q.isError ? <p role="alert" className="text-sm text-danger">{errorText(q.error).message}</p> : <AppealSummary data={q.data} />}
      <Select label="Decisión" value={decision} onChange={(e) => setDecision(e.target.value)} options={DECISIONS} />
      <Textarea label={decision === 'fail' ? 'Descripción de la revisión' : 'Comentario (opcional)'} value={comment} onChange={(e) => setComment(e.target.value)} hint={`${comment.length}/${MAX_APPEAL} caracteres`} />
    </FormDialog>
  )
}
