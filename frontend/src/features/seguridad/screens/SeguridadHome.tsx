import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '../../../shared/ui'
import { ACTIONS, errorText, fetchList, type Row } from '../api'
import { ActionHost, type ActiveAction } from '../flows/ActionHost'
import { leafPath } from '../../navigation/menuMap'
import { useSections } from '../../navigation/useSections'
import { buildParams, defaultValues } from '../engine/params'
import { str } from '../rules'
import { typeText, startTime } from './cells'

const FILTERS = [{ kind: 'dates' as const }]
const SIZE = 5

/** Portada de «Seguridad activa»: bandeja de alarmas pendientes de hoy y accesos a todas las pantallas. */
export default function SeguridadHome() {
  const qc = useQueryClient()
  const section = useSections().find((s) => s.id === 'seguridad')
  const [action, setAction] = useState<ActiveAction>()
  const handleLeaf = section?.leaves.find((l) => l.name === 'safeAlarmHandle')

  const q = useQuery({
    queryKey: ['seg', 'inbox'],
    queryFn: ({ signal }) => fetchList(ACTIONS.alarmList, { ...buildParams(FILTERS, defaultValues(FILTERS)), handleStatus: 0, vehiIdnos: '*', objectType: 7, isTicket: 'Y' }, 1, SIZE, signal),
  })

  return (
    <div>
      <PageHeader title="Seguridad activa" description="Alarmas por atender y acceso a toda la gestión de seguridad." />
      <section aria-label="Alarmas pendientes de hoy" className="mb-8">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Alarmas pendientes de hoy{q.data ? ` (${q.data.total})` : ''}</h2>
          {handleLeaf && (
            <Link to={handleLeaf.to} className="inline-flex min-h-touch items-center text-sm text-accent hover:underline">
              Ver todas
            </Link>
          )}
        </div>
        {q.isPending ? (
          <div role="status" aria-label="Cargando alarmas pendientes" className="flex flex-col gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : q.isError ? (
          errorText(q.error).forbidden ? (
            <ErrorState title="Sin permiso" message="Tu cuenta no puede ver las alarmas de seguridad activa." />
          ) : (
            <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
          )
        ) : q.data.rows.length === 0 ? (
          <EmptyState title="Sin alarmas pendientes" description="No hay alarmas sin procesar hoy." />
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {q.data.rows.map((r: Row) => (
              <li key={str(r, 'guid')} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">
                    {str(r, 'vehiIdno')} · {typeText(r)}
                  </p>
                  <p className="text-sm text-muted">
                    {startTime(r)} · {str(r, 'driverInfo') || 'Sin conductor'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setAction({ id: 'evidence', rows: [r] })}>
                    Ver evidencia
                  </Button>
                  <Button onClick={() => setAction({ id: 'handle', rows: [r] })}>Manejar</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-8">
        {section?.groups.map((g, i) => (
          <section key={`${g.label}-${i}`} aria-label={g.label || section.label}>
            {g.label && <h2 className="mb-2 text-sm font-medium text-muted">{g.label}</h2>}
            <ul className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((leaf) => (
                <li key={leaf.name} className="border-b border-line">
                  <Link to={leafPath('seguridad', leaf.name)} className="flex min-h-touch items-center justify-between gap-2 py-2 text-sm hover:text-accent">
                    <span className="min-w-0 break-words">{leaf.label}</span>
                    <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {action && (
        <ActionHost
          action={action}
          onClose={() => setAction(undefined)}
          onDone={() => void qc.invalidateQueries({ queryKey: ['seg'] })}
          onOpen={setAction}
        />
      )}
    </div>
  )
}
