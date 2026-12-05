import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Button, Checkbox, Select, toast } from '../../../shared/ui'
import { gw } from '../../../shared/api/gw'
import { ACTIONS, assertOk, call, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { Textarea } from '../engine/Textarea'
import { useAccountId, usePerms } from '../identity'
import { FALSE_REASONS, HANDLE_WAYS, str } from '../rules'
import { checkFile, HANDLE_FILE, uploadFile } from '../upload'
import { toGwAlarms } from './alarmList'
import { buildHandleBody, FALSE_REASON_CODE, MAX_TEXT, MESSAGE_TYPES, REPORT_RESULTS } from './handleModel'
import { errorMessage } from './errors'
import { FormDialog } from './FormDialog'

interface LastMsg extends CmsEnvelope {
  infos?: Array<{ type?: number; content?: string; types?: string }>
  listTTs?: Array<{ id: number; content: string; type?: number }>
}

/** Frases comunes del operador: insertar, añadir y borrar. */
function Phrases({ onPick, canEdit }: { onPick: (text: string) => void; canEdit: boolean }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['seg', 'tts-last'], queryFn: async () => assertOk(await call<LastMsg>(ACTIONS.ttsLast)) })
  const [adding, setAdding] = useState('')
  const phrases = (q.data?.listTTs ?? []).filter((p) => p.type === 1)
  const refresh = () => qc.invalidateQueries({ queryKey: ['seg', 'tts-last'] })

  const add = async () => {
    const text = adding.trim()
    if (!text) return
    try {
      const res = assertOk(await call<CmsEnvelope & { infos?: unknown }>(ACTIONS.ttsAdd, undefined, { body: { content: encodeURIComponent(text), type: 1 } }))
      if (!res.infos) toast.error('Esa frase ya existe.')
      else {
        toast.success('Frase añadida.')
        setAdding('')
        await refresh()
      }
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  const del = async (id: number) => {
    try {
      assertOk(await call(ACTIONS.ttsDel, { ttsId: id }))
      toast.success('Frase eliminada.')
      await refresh()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <details className="rounded border border-line px-3 py-2">
      <summary className="min-h-touch cursor-pointer py-2 text-sm font-medium">Frases comunes ({phrases.length})</summary>
      <ul className="flex flex-col divide-y divide-line text-sm">
        {phrases.length === 0 && <li className="py-2 text-muted">Todavía no hay frases guardadas.</li>}
        {phrases.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2">
            <button type="button" className="min-h-touch min-w-0 flex-1 break-words text-left hover:text-accent" onClick={() => onPick(p.content)}>
              {p.content}
            </button>
            {canEdit && (
              <button type="button" aria-label={`Eliminar la frase «${p.content}»`} className="inline-flex h-11 w-11 items-center justify-center rounded hover:bg-subtle" onClick={() => void del(p.id)}>
                <Trash2 aria-hidden className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
            Nueva frase
            <input className="min-h-touch rounded border border-line bg-surface px-3 text-base font-normal" value={adding} maxLength={MAX_TEXT} onChange={(e) => setAdding(e.target.value)} />
          </label>
          <Button variant="secondary" onClick={() => void add()}>
            Guardar frase
          </Button>
        </div>
      )}
    </details>
  )
}

/** Manejo por el comando `2/124` del servidor de usuarios; una o varias alarmas en un solo envío. */
export function HandleDialog({ rows, onClose, onDone }: { rows: Row[]; onClose: () => void; onDone: () => void }) {
  const accountId = useAccountId()
  const perms = usePerms()
  const last = useQuery({ queryKey: ['seg', 'tts-last'], queryFn: async () => assertOk(await call<LastMsg>(ACTIONS.ttsLast)) })
  const [m1, setM1] = useState(false)
  const [m2, setM2] = useState(true)
  const [m3, setM3] = useState(false)
  const [msgs, setMsgs] = useState<Record<string, boolean>>({})
  const [way, setWay] = useState('')
  const [reason, setReason] = useState('')
  const [report, setReport] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File>()
  const prefilled = useRef(false)

  // Como en el CMS, se precarga el último mensaje y las opciones usadas.
  useEffect(() => {
    const info = last.data?.infos?.find((i) => i.type === 1)
    if (!info || prefilled.current) return
    prefilled.current = true
    setText(info.content ?? '')
    const t = (info.types ?? '').split('|')
    if (t.length >= 4) {
      const tts = Number(t[0])
      setMsgs(Object.fromEntries(MESSAGE_TYPES.map((m) => [m.key, (tts & m.bit) > 0])))
      if (t[1] && t[1] !== '0') setWay(t[1])
      const byCode = Object.entries(FALSE_REASON_CODE).find(([, v]) => v.code === t[4])
      if (byCode) setReason(byCode[0])
      if (t[2] && t[2] !== '0') setReport(t[2])
    }
  }, [last.data])

  const falsePositive = way === '5'
  const ttsValue = MESSAGE_TYPES.reduce((n, m) => n + (msgs[m.key] ? m.bit : 0), 0)

  const validate = () => {
    if (!accountId) return 'No se pudo identificar tu cuenta. Recarga la página.'
    if (!m1 && !m2 && !m3) return 'Elige qué hacer: enviar un mensaje, manejar la alarma o informar a la plataforma.'
    if (m2 && !way) return 'Elige cómo se maneja la alarma.'
    if (m2 && falsePositive && !reason) return 'Elige el motivo del falso positivo.'
    if ((m1 || m2) && !text.trim()) return 'Escribe el contenido del manejo.'
    if (text.length > MAX_TEXT) return `El contenido admite hasta ${MAX_TEXT} caracteres.`
    if (m3 && !report) return 'Elige el estado del reporte.'
    if (file) return checkFile(file, HANDLE_FILE)
    return undefined
  }

  const submit = async () => {
    let list = toGwAlarms(rows, accountId as string)
    if (list.length === 0) throw new Error('Las alarmas no tienen una hora válida y no se pueden manejar.')
    if (file) {
      assertOk(await uploadFile(ACTIONS.uploadHandleFile, 'uploadFile', file, {}, { json: JSON.stringify({ fileName: encodeURI(file.name), dataList: list }) }) as CmsEnvelope)
    }
    const appeals = assertOk(await call<CmsEnvelope & { data?: Array<{ guid: string; approvalStatus: number }> }>(ACTIONS.appealByGuidStr, undefined, { body: { guidStr: list.map((l) => l.Guid).join(',') } }))
    const blocked = new Map((appeals.data ?? []).map((a) => [a.guid, a.approvalStatus]))
    list = list.filter((l) => !blocked.has(l.Guid) || blocked.get(l.Guid) === 3)
    if (list.length === 0) throw new Error('Las alarmas elegidas tienen una apelación en curso y no se pueden manejar.')
    const body = buildHandleBody({ m1, m2, m3, tts: ttsValue, way, reason, content: text.trim(), report, accountId: accountId as string, list })
    assertOk(await gw<CmsEnvelope>('user', 2, 124, undefined, body))
    const skipped = rows.length - list.length
    toast.success(
      list.length === 1
        ? `Alarma enviada: ${alarmLabel(rows[0]?.armType)} de ${str(rows[0] ?? {}, 'vehiIdno')}.`
        : `Se enviaron ${list.length} alarmas${skipped ? ` (${skipped} omitidas por apelación o sin hora válida)` : ''}.`,
    )
    onDone()
    onClose()
  }

  const single = rows.length === 1 ? rows[0] : undefined
  return (
    <FormDialog
      title={rows.length > 1 ? `Manejar ${rows.length} alarmas` : 'Manejar alarma'}
      submitLabel={rows.length > 1 ? `Enviar ${rows.length} alarmas` : 'Enviar'}
      onClose={onClose}
      validate={validate}
      submit={submit}
    >
      {single && (
        <p className="text-sm text-muted">
          {str(single, 'vehiIdno')} · {alarmLabel(single.armType)}
        </p>
      )}
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-medium">Qué hacer</legend>
        {perms.tts && <Checkbox label="Enviar un mensaje al equipo" checked={m1} onChange={(e) => setM1(e.target.checked)} />}
        <Checkbox label="Manejar la alarma" checked={m2} onChange={(e) => setM2(e.target.checked)} />
        <Checkbox label="Informar a la plataforma superior" checked={m3} onChange={(e) => setM3(e.target.checked)} />
      </fieldset>
      {m1 && perms.tts && (
        <fieldset className="flex flex-col sm:grid sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">Tipo de mensaje</legend>
          {MESSAGE_TYPES.map((m) => (
            <Checkbox key={m.key} label={m.label} checked={!!msgs[m.key]} onChange={(e) => setMsgs((s) => ({ ...s, [m.key]: e.target.checked }))} />
          ))}
        </fieldset>
      )}
      {m2 && <Select label="Cómo se maneja" value={way} onChange={(e) => setWay(e.target.value)} options={[{ value: '', label: 'Elige una opción' }, ...HANDLE_WAYS]} />}
      {m2 && falsePositive && (
        <Select
          label="Motivo del falso positivo"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          options={[{ value: '', label: 'Elige un motivo' }, ...FALSE_REASONS.map((r) => ({ value: r.value, label: FALSE_REASON_CODE[r.value]?.label ?? r.label }))]}
        />
      )}
      {(m1 || m2) && (
        <>
          <Textarea label="Contenido" value={text} maxLength={MAX_TEXT + 20} onChange={(e) => setText(e.target.value)} hint={`${text.length}/${MAX_TEXT} caracteres`} />
          <Phrases onPick={setText} canEdit />
        </>
      )}
      {m3 && <Select label="Estado del reporte" value={report} onChange={(e) => setReport(e.target.value)} options={[{ value: '', label: 'Elige el estado' }, ...REPORT_RESULTS]} />}
      {m2 && rows.length >= 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Adjunto del operador (opcional)
          <input type="file" accept={HANDLE_FILE.extensions.map((x) => `.${x}`).join(',')} className="min-h-touch text-base font-normal" onChange={(e) => setFile(e.target.files?.[0])} />
          <span className="text-sm font-normal text-muted">jpg, jpeg, png, txt, doc, docx o pdf; hasta 10 MB.</span>
        </label>
      )}
    </FormDialog>
  )
}
