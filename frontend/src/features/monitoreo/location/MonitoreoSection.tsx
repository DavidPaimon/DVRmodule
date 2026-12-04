import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { useSections } from '../../navigation/useSections'

const DESCRIPTIONS: Record<string, string> = {
  weizhi: 'Mapa, árbol de vehículos, estados y alarmas en vivo.',
  group_monitor: 'Sigue varios vehículos de un grupo a la vez.',
  multi_track: 'Recorridos en vivo de varios vehículos juntos.',
  safety_monitor: 'Alertas de seguridad activa y asistencia al conductor.',
}

/** Portada de la sección Monitoreo: tarjetas hacia sus pantallas. */
export default function MonitoreoSection() {
  const section = useSections().find((s) => s.id === 'monitoreo')
  const leaves = section?.leaves ?? []
  return (
    <div>
      <PageHeader title={section?.label ?? 'Monitoreo'} description="Elige cómo quieres ver tu flota." />
      {leaves.length === 0 ? (
        <EmptyState title="Sin pantallas de monitoreo" description="Tu cuenta no tiene funciones de esta sección." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {leaves.map((leaf) => (
            <li key={leaf.name}>
              <Link to={leaf.to} className="flex min-h-touch items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 hover:border-accent">
                <span className="min-w-0">
                  <span className="block font-medium">{leaf.label}</span>
                  {DESCRIPTIONS[leaf.name] && <span className="mt-1 block text-sm text-muted">{DESCRIPTIONS[leaf.name]}</span>}
                </span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
