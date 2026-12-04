import { Construction } from 'lucide-react'
import type { FeatureProps } from '../../app/featureRegistry'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { reportByName } from './catalog'
import ReportPage from './ReportPage'

/** Pantalla registrada para cada hoja de reportes: motor genérico o aviso si el reporte aún no se puede consultar. */
export default function ReportRoute({ leaf }: FeatureProps) {
  const def = reportByName(leaf.name)
  if (def && def.kind === 'report') return <ReportPage key={def.name} def={def} />
  return (
    <div>
      <PageHeader title={leaf.label} description={leaf.path.join(' › ') || undefined} />
      <EmptyState
        icon={<Construction className="h-8 w-8" />}
        title="Todavía no disponible"
        description="Este reporte usa un servicio del CMS que aún no está conectado a esta versión. Mientras tanto puedes consultarlo en CMSV6."
      />
    </div>
  )
}
