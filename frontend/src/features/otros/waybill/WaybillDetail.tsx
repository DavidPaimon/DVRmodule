import { useQuery } from '@tanstack/react-query'
import { ErrorState, Skeleton } from '../../../shared/ui'
import { describeError } from '../../gestion/engine/errors'
import type { Row } from '../../gestion/engine/types'
import { showDateTime, text } from '../../gestion/engine/values'
import { RowDetailDialog } from '../ui/RowDetailDialog'

export const APPROVAL_STEP: Record<string, string> = { '0': 'Pendiente', '1': 'Aprobó', '2': 'Rechazó' }
const LINE_TYPE: Record<string, string> = { '0': 'Salida', '1': 'Paso', '2': 'Llegada' }

const arr = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : [])

/** Detalle de una solicitud: datos, itinerario e historial de aprobación (lo que muestra `approvalInfo`/`applyForm` en CMSV6). */
export function WaybillDetail({ title, queryKey, load, onClose }: { title: string; queryKey: unknown[]; load: () => Promise<Row>; onClose: () => void }) {
  const q = useQuery({ queryKey: ['otros', 'waybill-detail', ...queryKey], queryFn: load, retry: false })
  const info = (q.data?.wayBillInfo ?? {}) as Row
  const steps = arr(q.data?.approval)
  const lines = arr(info.ld)
  const file = typeof info.fl === 'string' ? info.fl.split('/').pop() : ''
  return (
    <RowDetailDialog
      title={title}
      onClose={onClose}
      items={
        q.isSuccess
          ? [
              { label: 'Número de solicitud', value: text(info.an) },
              { label: 'Unidad', value: text(info.cn) },
              { label: 'Fecha', value: showDateTime(info.fd) },
              { label: 'Tipo de ruta', value: text(info.wn) },
              { label: 'Responsable', value: text(info.up) },
              { label: 'Teléfono', value: text(info.pn) },
              { label: 'Lugar de recogida', value: text(info.ul) },
              { label: 'Pasajero', value: text(info.pg) },
              { label: 'Número de pasajeros', value: text(info.tal) },
              { label: 'Motivo', value: text(info.rs) },
              { label: 'Adjunto', value: file ? `${file} (la descarga se hace desde CMSV6)` : '—' },
            ]
          : []
      }
    >
      {q.isLoading && <Skeleton className="mt-4 h-24 w-full" />}
      {q.isError && <ErrorState message={describeError(q.error).message} onRetry={() => void q.refetch()} />}
      {q.isSuccess && lines.length > 0 && (
        <section className="mt-6" aria-label="Itinerario">
          <h3 className="mb-2 text-sm font-semibold text-muted">Itinerario</h3>
          <ol className="space-y-1 text-sm">
            {lines.map((l, i) => (
              <li key={i}>
                {LINE_TYPE[String(l.st)] ?? 'Paso'}: {text(l.pl)} ({showDateTime(l.dt)})
              </li>
            ))}
          </ol>
        </section>
      )}
      {q.isSuccess && (
        <section className="mt-6" aria-label="Historial de aprobación">
          <h3 className="mb-2 text-sm font-semibold text-muted">Historial de aprobación</h3>
          {steps.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay pasos de aprobación registrados.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {steps.map((s, i) => (
                <li key={i} className="rounded border border-line px-3 py-2">
                  <p className="font-medium">
                    {i + 1}. {text(s.anm)} <span className="font-normal text-muted">({text(s.pnm)})</span>
                  </p>
                  <p>
                    {APPROVAL_STEP[String(s.stu)] ?? 'Pendiente'}
                    {s.stu ? ` el ${showDateTime(s.time)}` : ''}
                  </p>
                  {s.rk ? <p className="text-muted">Observación: {String(s.rk)}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </RowDetailDialog>
  )
}
