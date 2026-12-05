import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pause, Play } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { Input } from '../../../shared/ui/Input'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { toast } from '../../../shared/ui/toastStore'
import { addDownloadTask, deleteDownloadTask, queryDownloadTasks, updateMediaRemark } from '../api/media'
import { controlFtpTask, deleteMediaFile } from '../api/cpp'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { formatLocal, formatServer, fromInputValue, toInputValue, toServerString } from '../lib/dates'
import { useDownloads } from '../lib/downloads'
import { safeFileName } from '../lib/download'
import { TASK_STATUS, type DownloadTask, type MediaFile } from './files'

const EXT: Record<number, string> = { 1: 'jpg', 2: 'mp4', 4: 'log', 5: 'mp3' }

export function downloadName(f: MediaFile, plate: string): string {
  const d = new Date(f.beginMs)
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`
  const base = f.file.split(/[\\/]/).pop() ?? ''
  const ext = /\.([a-z0-9]{2,5})$/i.exec(base)?.[1]
  return safeFileName(`${plate}-CH${f.chn + 1}-${stamp}.${ext && ext !== 'picfile' ? ext : EXT[f.fileAttr] ?? 'bin'}`)
}

export function useFileDownload(plate: string) {
  const start = useDownloads((s) => s.start)
  return (f: MediaFile) => {
    const name = downloadName(f, plate)
    start(name, mediaUrl('download', { devIdno: f.devIdno, path: f.file, length: f.len, offset: f.off, mtype: 1, name, storage: f.loc !== 1 ? true : undefined }), f.len)
    toast.info(`Descarga en cola: ${name}. Puedes seguirla en «Descargas».`)
  }
}

export const sanitizeLabel = (s: string, max: number) => s.replace(/[@#,|?<>"':*\\]/g, '').slice(0, max)

/* ---------- Etiquetar ---------- */
export function RemarkDialog({ file, onClose, onSaved }: { file: MediaFile | null; onClose: () => void; onSaved: (f: MediaFile, remark: string) => void }) {
  const [text, setText] = useState('')
  const [prev, setPrev] = useState<MediaFile | null>(null)
  if (file !== prev) {
    setPrev(file)
    setText(file?.label ?? '')
  }
  const save = useMutation({
    mutationFn: () => updateMediaRemark(file!, text.trim()),
    onSuccess: () => {
      toast.success(`Etiqueta guardada: «${text.trim() || 'sin etiqueta'}».`)
      onSaved(file!, text.trim())
      onClose()
    },
    onError: (e) => toast.error(`No se guardó la etiqueta. ${friendlyError(e)}`),
  })
  return (
    <Dialog open={!!file} onClose={onClose} title="Etiquetar grabación" footer={<><Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancelar</Button><Button onClick={() => save.mutate()} loading={save.isPending}>Guardar etiqueta</Button></>}>
      <Input label="Etiqueta" value={text} maxLength={64} onChange={(e) => setText(sanitizeLabel(e.target.value, 64))} hint="Hasta 64 caracteres. No se permiten los símbolos @ # , | ? &lt; &gt; comillas : * ni la barra invertida."
        />
    </Dialog>
  )
}

/* ---------- Borrar (destructivo, solo mocks hasta que exista la ruta del BFF) ---------- */
export function DeleteFileDialog({ file, plate, onClose, onDeleted }: { file: MediaFile | null; plate: string; onClose: () => void; onDeleted: (f: MediaFile) => void }) {
  const del = useMutation({
    mutationFn: () => deleteMediaFile(file!),
    onSuccess: () => {
      toast.success('Grabación borrada del servidor.')
      onDeleted(file!)
      onClose()
    },
    onError: (e) => toast.error(`No se borró la grabación. ${friendlyError(e)}`),
  })
  return (
    <ConfirmDialog open={!!file} title="Borrar grabación" confirmLabel="Borrar grabación" cancelLabel="No borrar" busy={del.isPending} onClose={onClose} onConfirm={() => del.mutate()}>
      {file && (
        <p>Se borrará del servidor la grabación de <strong>{plate}</strong>, canal {file.chn + 1}, del <strong>{formatLocal(new Date(file.beginMs), true)}</strong> al {formatLocal(new Date(file.endMs), true)}. <strong>No se puede recuperar.</strong></p>
      )}
    </ConfirmDialog>
  )
}

/* ---------- Descarga por tramo (crea tarea en el servidor) ---------- */
export function SegmentDialog({ file, plate, onClose }: { file: MediaFile | null; plate: string; onClose: () => void }) {
  const [begin, setBegin] = useState('')
  const [end, setEnd] = useState('')
  const [tag, setTag] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [prev, setPrev] = useState<MediaFile | null>(null)
  if (file !== prev) {
    setPrev(file)
    if (file) {
      setBegin(toInputValue(new Date(file.beginMs)))
      setEnd(toInputValue(new Date(file.endMs)))
      setTag('')
      setErr(null)
    }
  }
  const add = useMutation({
    mutationFn: async () => {
      const a = fromInputValue(begin)
      const b = fromInputValue(end)
      if (!file) return
      if (!a || !b) throw new Error('Indica el inicio y el fin del tramo.')
      if (a.getTime() > b.getTime()) throw new Error('El inicio no puede ser posterior al fin.')
      if (a.getTime() < file.beginMs - 59_000 || b.getTime() > file.endMs + 59_000) throw new Error(`El tramo debe estar dentro de la grabación (${formatLocal(new Date(file.beginMs), true)} a ${formatLocal(new Date(file.endMs), true)}).`)
      const whole = Math.abs(a.getTime() - file.beginMs) < 60_000 && Math.abs(b.getTime() - file.endMs) < 60_000
      await addDownloadTask({
        label: tag.trim(), rangeBegin: toServerString(a), rangeEnd: toServerString(b), fileBegin: toServerString(new Date(file.beginMs)), fileEnd: toServerString(new Date(file.endMs)),
        direct: whole && file.stream !== 1, devIdno: file.devIdno, path: file.file, type: file.fileAttr, length: file.len, channel: file.chn,
      })
    },
    onSuccess: () => {
      toast.success('Tarea creada. El equipo subirá el tramo al servidor; sigue el avance en «Tareas de descarga».')
      onClose()
    },
    onError: (e) => setErr(friendlyError(e)),
  })
  return (
    <Dialog open={!!file} onClose={onClose} title="Descargar un tramo" footer={<><Button variant="secondary" onClick={onClose} disabled={add.isPending}>Cancelar</Button><Button onClick={() => { setErr(null); add.mutate() }} loading={add.isPending}>Crear tarea de descarga</Button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Vehículo <strong className="text-fg">{plate}</strong>, canal {file ? file.chn + 1 : ''}. El equipo sube el tramo al servidor de almacenamiento y luego podrás descargarlo.</p>
        <Input label="Inicio del tramo" type="datetime-local" step={1} value={begin} onChange={(e) => setBegin(e.target.value)} />
        <Input label="Fin del tramo" type="datetime-local" step={1} value={end} onChange={(e) => setEnd(e.target.value)} />
        <Input label="Etiqueta (opcional)" value={tag} maxLength={240} onChange={(e) => setTag(sanitizeLabel(e.target.value, 240))} />
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Dialog>
  )
}

/* ---------- Tareas de descarga / carga FTP ---------- */
export function TasksDialog({ open, onClose, devIdnos }: { open: boolean; onClose: () => void; devIdnos: string[] }) {
  const qc = useQueryClient()
  const key = ['reproduccion', 'tasks', devIdnos.join(',')]
  const q = useQuery({ queryKey: key, queryFn: ({ signal }) => queryDownloadTasks(devIdnos, signal), enabled: open && devIdnos.length > 0, refetchInterval: (query) => (query.state.data?.some((t) => t.status === 1 || t.status === 0) ? 3000 : false), refetchIntervalInBackground: false })
  const [confirm, setConfirm] = useState<{ task: DownloadTask; kind: 'cancel' | 'delete' } | null>(null)
  const ctl = useMutation({
    mutationFn: async (v: { task: DownloadTask; action: 'pause' | 'resume' | 'cancel' | 'delete' }) => {
      if (v.action === 'delete') await deleteDownloadTask(v.task.id)
      else await controlFtpTask(v.task.devIdno, v.task.sequence, v.action)
    },
    onSuccess: (_d, v) => {
      toast.success(v.action === 'pause' ? 'Tarea en pausa.' : v.action === 'resume' ? 'Tarea reanudada.' : v.action === 'cancel' ? 'Tarea cancelada.' : 'Tarea quitada de la lista.')
      setConfirm(null)
      void qc.invalidateQueries({ queryKey: key })
    },
    onError: (e) => {
      toast.error(`No se pudo completar la orden. ${friendlyError(e)}`)
      setConfirm(null)
    },
  })
  const tasks = q.data ?? []
  return (
    <Dialog open={open} onClose={onClose} title="Tareas de descarga">
      {q.isLoading ? (
        <p role="status" className="text-sm text-muted">Cargando tareas…</p>
      ) : q.isError ? (
        <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState title="Sin tareas" description="Cuando pidas la descarga de un tramo del equipo, aparecerá aquí con su avance." />
      ) : (
        <ul className="flex flex-col gap-4">
          {tasks.map((t) => (
            <li key={`${t.devIdno}-${t.sequence}`} className="flex flex-col gap-1.5 border-b border-line pb-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{t.label || `Tarea ${t.sequence}`}</span>
                <span>{TASK_STATUS[t.status] ?? `Estado ${t.status}`}</span>
              </div>
              <span className="text-muted">{formatServer(t.begin, true)} a {formatServer(t.end, true)}</span>
              <progress max={100} value={t.progress} aria-label={`Progreso de ${t.label || `tarea ${t.sequence}`}`} className="h-2 w-full" />
              <span className="text-xs text-muted">{t.progress.toFixed(0)} %{t.estimated ? ` de ${(t.estimated / 1048576).toFixed(1)} MB` : ''}{t.speed ? ` · ${(t.speed / 1024).toFixed(0)} KB/s` : ''}</span>
              <div className="flex flex-wrap gap-2">
                {t.status === 1 && <Button variant="secondary" onClick={() => ctl.mutate({ task: t, action: 'pause' })} disabled={ctl.isPending}><Pause aria-hidden className="h-4 w-4" />Pausar</Button>}
                {(t.status === 0 || t.status === 2) && <Button variant="secondary" onClick={() => ctl.mutate({ task: t, action: 'resume' })} disabled={ctl.isPending}><Play aria-hidden className="h-4 w-4" />Continuar</Button>}
                {(t.status === 0 || t.status === 1) && <Button variant="secondary" onClick={() => setConfirm({ task: t, kind: 'cancel' })}>Cancelar tarea</Button>}
                {t.status !== 0 && t.status !== 1 && <Button variant="secondary" onClick={() => setConfirm({ task: t, kind: 'delete' })}>Quitar de la lista</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.kind === 'cancel' ? 'Cancelar tarea de descarga' : 'Quitar tarea de la lista'}
        confirmLabel={confirm?.kind === 'cancel' ? 'Cancelar tarea' : 'Quitar tarea'}
        cancelLabel="Volver"
        busy={ctl.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && ctl.mutate({ task: confirm.task, action: confirm.kind === 'cancel' ? 'cancel' : 'delete' })}
      >
        {confirm?.kind === 'cancel' ? (
          <p>Se enviará la orden de cancelar al equipo <strong>{confirm.task.devIdno}</strong> para la tarea «{confirm.task.label || confirm.task.sequence}». Lo subido hasta ahora se pierde.</p>
        ) : (
          <p>Se quitará de la lista la tarea «{confirm?.task.label || confirm?.task.sequence}» del equipo <strong>{confirm?.task.devIdno}</strong>.</p>
        )}
      </ConfirmDialog>
    </Dialog>
  )
}
