import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { toast } from '../../../shared/ui/toastStore'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { formatServer } from '../lib/dates'
import { REASON_TEXT, RESULT_TEXT, findDriver, saveIdentification, type EvidenceItem } from './api'

const imgSrc = (u: string): string => (u.startsWith('/api/media/') ? u : u ? mediaUrl('alarm-image', { path: u, length: 0, offset: 0, name: 'rostro.jpg' }) : '')

/** Comparación de la referencia del conductor con la captura, y corrección manual del resultado. */
export function DriverIdentification({ item }: { item: EvidenceItem }) {
  const idn = item.identification!
  const qc = useQueryClient()
  const driver = useQuery({ queryKey: ['reproduccion', 'driver', item.driverId, item.devIdno], queryFn: ({ signal }) => findDriver(item.driverId, item.devIdno, signal), retry: false })
  const [text, setText] = useState('')
  const [success, setSuccess] = useState('1')
  const [confirm, setConfirm] = useState(false)
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null)
  const save = useMutation({
    mutationFn: () => saveIdentification({ guid: item.guid, text: text.trim(), time: item.time, success: success === '1' }),
    onSuccess: () => {
      setDone({ ok: success === '1', text: text.trim() })
      setConfirm(false)
      toast.success(`Resultado corregido a «${success === '1' ? 'identificación exitosa' : 'identificación fallida'}».`)
      void qc.invalidateQueries({ queryKey: ['reproduccion', 'evidenceList'] })
    },
    onError: (e) => {
      setConfirm(false)
      toast.error(`No se guardó la corrección. ${friendlyError(e)}`)
    },
  })
  const processed = idn.status !== 0 || done !== null
  const result = done ? (done.ok ? 1 : 0) : idn.result
  return (
    <section aria-label="Identificación del conductor" className="flex flex-col gap-3 rounded border border-line p-3">
      <h3 className="text-base font-semibold">Identificación del conductor</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <figure className="flex flex-col gap-1">
          {idn.referenceImage ? <img src={imgSrc(idn.referenceImage)} alt="Foto de referencia del conductor" className="aspect-square w-full rounded bg-subtle object-contain" /> : <div className="flex aspect-square items-center justify-center rounded bg-subtle text-sm text-muted">Sin foto de referencia</div>}
          <figcaption className="text-xs text-muted">Foto de referencia</figcaption>
        </figure>
        <figure className="flex flex-col gap-1">
          {idn.captureImage ? <img src={imgSrc(idn.captureImage)} alt="Captura del conductor durante la alarma" className="aspect-square w-full rounded bg-subtle object-contain" /> : <div className="flex aspect-square items-center justify-center rounded bg-subtle text-sm text-muted">Sin captura</div>}
          <figcaption className="text-xs text-muted">Captura</figcaption>
        </figure>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Resultado</dt><dd className="font-medium">{RESULT_TEXT[result] ?? `Código ${result}`}</dd>
        {idn.similarity !== null && result !== -2 && <><dt className="text-muted">Similitud</dt><dd>{idn.similarity.toFixed(0)} %</dd></>}
        {idn.reasonCode !== null && <><dt className="text-muted">Detalle</dt><dd>{REASON_TEXT[idn.reasonCode] ?? `Código ${idn.reasonCode}`}</dd></>}
        <dt className="text-muted">Conductor registrado</dt><dd>{driver.isLoading ? 'Consultando…' : driver.data?.name || item.driverName || 'No existe en el sistema'}</dd>
        {processed && (
          <>
            <dt className="text-muted">Estado</dt><dd>Tramitada{idn.handleUser ? ` por ${idn.handleUser}` : ''}{idn.handleTime ? ` el ${formatServer(idn.handleTime, true)}` : ''}</dd>
            {(done?.text || idn.handleContent) && <><dt className="text-muted">Comentario</dt><dd className="break-words">{done?.text || idn.handleContent}</dd></>}
          </>
        )}
      </dl>
      {!processed && (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (!save.isPending) setConfirm(true) }}>
          <Select label="Resultado correcto" value={success} onChange={(e) => setSuccess(e.target.value)} options={[{ value: '1', label: 'Identificación exitosa' }, { value: '0', label: 'Identificación fallida' }]} />
          <Input label="Comentario (opcional)" value={text} maxLength={60} onChange={(e) => setText(e.target.value)} hint="Hasta 60 caracteres." />
          <Button type="submit">Corregir resultado</Button>
        </form>
      )}
      <ConfirmDialog open={confirm} danger={false} title="Corregir resultado" confirmLabel="Guardar corrección" busy={save.isPending} onClose={() => setConfirm(false)} onConfirm={() => save.mutate()}>
        <p>Se registrará que la identificación de <strong>{item.plate}</strong> del {formatServer(item.time, true)} fue <strong>{success === '1' ? 'exitosa' : 'fallida'}</strong>. Después no podrás cambiarla desde aquí.</p>
      </ConfirmDialog>
    </section>
  )
}
