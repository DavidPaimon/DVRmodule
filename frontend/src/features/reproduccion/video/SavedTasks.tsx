import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Play, Tag } from 'lucide-react'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { toast } from '../../../shared/ui/toastStore'
import { SAVED_PAGE, SAVED_STATUS, MAX_TAG, getVideoTag, listSavedTasks, setVideoTag, type SavedTask } from '../api/media'
import { friendlyError } from '../api/errors'
import { endOfDay, fromInputValue, startOfDay, toInputValue } from '../lib/dates'
import { useDownloads } from '../lib/downloads'
import { NO_REPLAY_PERMISSION, supportsVideoReplay } from '../lib/vehicleRules'
import { sanitizeLabel } from './FileActions'
import type { MediaFile } from './files'

/** Archivo reproducible a partir de una tarea guardada (downloadTask.js: loc 2 para reproducir, 4 para descargar). */
export function savedToMediaFile(t: SavedTask, loc: 2 | 4): MediaFile | null {
  if (t.fileBeginMs === null || t.fileEndMs === null || !t.path) return null
  const day = new Date(t.fileBeginMs.valueOf())
  const midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
  return {
    key: `saved-${t.id}`, devIdno: t.devIdno, chn: t.channel ?? 0, chnMask: 0, year: day.getFullYear() % 100, mon: day.getMonth() + 1, day: day.getDate(),
    beg: Math.round((t.fileBeginMs - midnight) / 1000), end: Math.round((t.fileEndMs - midnight) / 1000), beginMs: t.fileBeginMs, endMs: t.fileEndMs, type: t.videoType, arm: 0, arm1: 0, arm2: 0,
    loc, svr: 0, file: t.path, len: t.sizeBytes, off: 0, res: null, stream: null, store: null, label: t.label, mediaType: 0, sourceId: '', fileAttr: 2, isAlarm: t.videoType !== 0,
  }
}

/** Tareas de descarga ya creadas en el servidor (downloadTasklist): filtros, etiqueta, descarga y reproducción. */
export function SavedTasksDialog({ open, onClose, devIdnos, vehicles, onPlay }: { open: boolean; onClose: () => void; devIdnos: string[]; vehicles: Array<{ plate: string; devIdnos: string[] }>; onPlay: (f: MediaFile) => void }) {
  const qc = useQueryClient()
  const [begin, setBegin] = useState(() => toInputValue(startOfDay(new Date(Date.now() - 7 * 86400000))))
  const [end, setEnd] = useState(() => toInputValue(endOfDay(new Date())))
  const [status, setStatus] = useState('0')
  const [tag, setTag] = useState('')
  const [page, setPage] = useState(1)
  const [applied, setApplied] = useState<{ b: Date; e: Date; status: number; tag: string } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [editing, setEditing] = useState<SavedTask | null>(null)
  const start = useDownloads((s) => s.start)
  const q = useQuery({
    queryKey: ['reproduccion', 'savedTasks', applied?.b.getTime(), applied?.e.getTime(), applied?.status, applied?.tag, devIdnos.join(','), page],
    queryFn: ({ signal }) => listSavedTasks({ begin: applied!.b, end: applied!.e, status: applied!.status, devIdnos, tag: applied!.tag, page }, signal),
    enabled: open && !!applied && devIdnos.length > 0, retry: false, placeholderData: (p) => p,
  })
  const plateOf = useMemo(() => new Map(vehicles.flatMap((v) => v.devIdnos.map((d) => [d, v.plate] as const))), [vehicles])
  const vehicleOf = useMemo(() => new Map(vehicles.flatMap((v) => v.devIdnos.map((d) => [d, v] as const))), [vehicles])
  const search = () => {
    const b = fromInputValue(begin)
    const e = fromInputValue(end)
    if (!b || !e) return setErr('Indica el inicio y el fin.')
    if (b.getTime() > e.getTime()) return setErr('El fin no puede ser anterior al inicio.')
    setErr(null)
    setPage(1)
    setApplied({ b, e, status: Number(status), tag: tag.trim() })
  }
  const d = q.data
  const play = (t: SavedTask) => {
    if (!supportsVideoReplay(vehicleOf.get(t.devIdno))) return toast.error(NO_REPLAY_PERMISSION)
    const f = savedToMediaFile(t, 2)
    if (!f) return toast.error('La tarea no tiene un archivo para reproducir.')
    onPlay(f)
    onClose()
  }
  const download = (t: SavedTask) => {
    const f = savedToMediaFile(t, 4)
    if (!f) return toast.error('La tarea no tiene un archivo para descargar.')
    const name = `${plateOf.get(t.devIdno) ?? t.devIdno}-CH${(t.channel ?? 0) + 1}-${t.id}.mp4`
    start(name, mediaUrl('download', { devIdno: f.devIdno, path: f.file, length: f.len, offset: 0, mtype: 1, name, storage: true }), f.len)
    toast.info(`Descarga en cola: ${name}. Puedes seguirla en «Descargas».`)
  }
  return (
    <Dialog open={open} onClose={onClose} title="Tareas guardadas">
      <div className="flex flex-col gap-4">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); search() }}>
          <Input label="Inicio del archivo" type="datetime-local" value={begin} onChange={(e) => setBegin(e.target.value)} />
          <Input label="Fin del archivo" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} error={err ?? undefined} />
          <Select label="Estado" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '0', label: 'Todos' }, ...Object.entries(SAVED_STATUS).map(([k, l]) => ({ value: k, label: l }))]} />
          <Input label="Etiqueta contiene" value={tag} maxLength={MAX_TAG} onChange={(e) => setTag(sanitizeLabel(e.target.value, MAX_TAG))} />
          <div className="sm:col-span-2"><Button type="submit" disabled={devIdnos.length === 0}>Buscar tareas</Button>{devIdnos.length === 0 && <span className="ml-2 text-sm text-muted">Elige primero un vehículo con equipo de video.</span>}</div>
        </form>
        {!applied ? <EmptyState title="Busca tus tareas" description="Elige el rango y el estado para ver las descargas guardadas en el servidor." />
          : q.isLoading ? <p role="status" className="text-sm text-muted">Cargando tareas…</p>
          : q.isError ? <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} />
          : !d || d.rows.length === 0 ? <EmptyState title="Sin tareas" description="No hay tareas guardadas con esos filtros." />
          : (
            <>
              <ul className="flex flex-col gap-3">
                {d.rows.map((t) => (
                  <li key={t.id} className="flex flex-col gap-1 border-b border-line pb-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong>{plateOf.get(t.devIdno) ?? t.devIdno} · Canal {(t.channel ?? 0) + 1}</strong><span>{SAVED_STATUS[t.status] ?? `Estado ${t.status}`}</span></div>
                    <span className="text-muted">{t.fileBegin} a {t.fileEnd} · {(t.sizeBytes / 1048576).toFixed(2)} MB · {t.videoType === 0 ? 'Normal' : 'Alarma'} · {t.downloadType === 1 ? 'Archivo completo' : 'Por tramos'}</span>
                    <span>Etiqueta: {t.label || '-'}</span>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" disabled={t.status !== 4} onClick={() => play(t)} aria-label={`Reproducir tarea ${t.id}`}><Play aria-hidden className="h-4 w-4" />Reproducir</Button>
                      <Button variant="secondary" disabled={t.status !== 4} onClick={() => download(t)} aria-label={`Descargar tarea ${t.id}`}><Download aria-hidden className="h-4 w-4" />Descargar</Button>
                      <Button variant="secondary" onClick={() => setEditing(t)} aria-label={`Etiquetar tarea ${t.id}`}><Tag aria-hidden className="h-4 w-4" />Etiquetar</Button>
                    </div>
                  </li>
                ))}
              </ul>
              {d.totalPages > 1 && (
                <nav aria-label="Páginas de tareas" className="flex items-center justify-between gap-2">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
                  <span className="text-sm">Página {page} de {d.totalPages} ({d.total} tareas, {SAVED_PAGE} por página)</span>
                  <Button variant="secondary" disabled={page >= d.totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
                </nav>
              )}
            </>
          )}
      </div>
      <TagDialog task={editing} onClose={() => setEditing(null)} onSaved={() => void qc.invalidateQueries({ queryKey: ['reproduccion', 'savedTasks'] })} />
    </Dialog>
  )
}

/** Etiqueta de una tarea: lee la actual (`getVideoTag`) y guarda (`setVideoTag`). */
export function TagDialog({ task, onClose, onSaved }: { task: SavedTask | null; onClose: () => void; onSaved: () => void }) {
  const [edited, setEdited] = useState<string | null>(null)
  const [prev, setPrev] = useState<number | null>(null)
  const cur = useQuery({ queryKey: ['reproduccion', 'videoTag', task?.id], queryFn: ({ signal }) => getVideoTag(task!.id, signal), enabled: !!task, retry: false })
  if ((task?.id ?? null) !== prev) { setPrev(task?.id ?? null); setEdited(null) }
  const text = edited ?? cur.data ?? task?.label ?? ''
  const setText = (v: string) => setEdited(v)
  const save = useMutation({
    mutationFn: () => setVideoTag({ id: task!.id, loc: 2, label: text }),
    onSuccess: () => { toast.success(`Etiqueta guardada: «${text.trim()}».`); onSaved(); onClose() },
    onError: (e) => toast.error(`No se guardó la etiqueta. ${friendlyError(e)}`),
  })
  return (
    <Dialog open={!!task} onClose={onClose} title="Etiquetar tarea" footer={<><Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancelar</Button><Button onClick={() => save.mutate()} loading={save.isPending} disabled={!text.trim()}>Guardar etiqueta</Button></>}>
      <Input label="Etiqueta" value={text} maxLength={MAX_TAG} onChange={(e) => setText(sanitizeLabel(e.target.value, MAX_TAG))} hint={`Obligatoria, hasta ${MAX_TAG} caracteres.`} />
    </Dialog>
  )
}
