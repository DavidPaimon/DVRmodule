import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { useSections } from '../navigation/useSections'

const DESCRIPTIONS: Record<string, string> = {
  playback: 'Video grabado y recorridos históricos sobre el mapa.',
  'driver-identification-evidence': 'Fotos y resultado de la identificación del conductor.',
  'vehicle-operation-monitoring-evidence': 'Evidencias de la supervisión de la operación.',
  'equipment-failure-monitoring-evidence': 'Evidencias de fallas de equipos.',
}

/** Portada de Reproducción: tarjetas hacia sus pantallas. */
export default function ReproduccionSection() {
  const leaves = useSections().find((s) => s.id === 'reproduccion')?.leaves ?? []
  return (
    <div>
      <PageHeader title="Reproducción" description="Revisa video, recorridos y evidencias." />
      {leaves.length === 0 ? (
        <EmptyState title="Sin pantallas de reproducción" description="Tu cuenta no tiene funciones de esta sección." />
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
