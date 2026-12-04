import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ErrorState } from '../../shared/ui/ErrorState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Skeleton } from '../../shared/ui/Skeleton'
import { useAuth } from '../auth/store'
import { computeCounters } from '../monitoreo/data/filters'
import { useMonitorVehicles } from '../monitoreo/data/useMonitorVehicles'
import { sectionPath } from '../navigation/menuMap'
import { useSections } from '../navigation/useSections'
import { KpiGrid } from './charts/Kpi'

const fmt = (n: number) => n.toLocaleString('es-CO')

/** Portada: resumen en vivo de la flota y accesos a las secciones a las que el usuario tiene permiso. */
export default function InicioSection() {
  const account = useAuth((s) => s.me?.account)
  const sections = useSections().filter((s) => s.id !== 'inicio' && s.leaves.length > 0)
  const home = useSections().find((s) => s.id === 'inicio')
  const { vehicles, isLoading, isError, error, refetchFleet } = useMonitorVehicles()
  const c = computeCounters(vehicles)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={account ? `Hola, ${account}` : 'Inicio'} description="Así está tu flota ahora." />
      {isLoading ? (
        <Skeleton className="h-28 w-full" />
      ) : isError ? (
        <ErrorState title="No se pudo cargar la flota" message={error instanceof Error ? error.message : 'Intenta de nuevo.'} onRetry={refetchFleet} />
      ) : vehicles.length === 0 ? (
        <EmptyState title="Sin vehículos" description="Tu cuenta no tiene vehículos asignados todavía." />
      ) : (
        <KpiGrid
          label="Resumen de la flota"
          items={[
            { label: 'Vehículos', value: fmt(c.total) },
            { label: 'En línea', value: fmt(c.online), hint: `${c.onlineRate.toFixed(1)} %` },
            { label: 'Fuera de línea', value: fmt(c.offline) },
            { label: 'En movimiento', value: fmt(c.moving) },
            { label: 'Con alarma', value: fmt(c.alarm) },
            { label: 'Sin GPS válido', value: fmt(c.invalid) },
          ]}
        />
      )}
      {home?.leaves.map((l) => (
        <Link key={l.name} to={l.to} className="flex min-h-touch items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 hover:border-accent">
          <span><span className="block font-medium">{l.label}</span><span className="block text-sm text-muted">Indicadores de operación y de seguridad activa, con gráficas y tablas.</span></span>
          <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      ))}
      {sections.length > 0 && (
        <section aria-label="Accesos">
          <h2 className="mb-2 text-sm font-medium text-muted">Ir a</h2>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {sections.map((s) => (
              <li key={s.id}>
                <Link to={sectionPath(s.id)} className="flex min-h-touch items-center justify-between gap-2 rounded-lg border border-line bg-surface px-4 py-2 hover:border-accent">
                  <span><span className="block font-medium">{s.label}</span><span className="block text-xs text-muted">{s.leaves.length} {s.leaves.length === 1 ? 'función' : 'funciones'}</span></span>
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
