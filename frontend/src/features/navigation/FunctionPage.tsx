import type { ComponentType } from 'react'
import { useParams } from 'react-router-dom'
import { Construction } from 'lucide-react'
import { EmptyState, PageHeader } from '../../shared/ui'
import { NotFoundPage } from '../../app/NotFoundPage'
import { featureFor, type FeatureProps } from '../../app/featureRegistry'
import { findLeaf } from './menuMap'
import { useSections } from './useSections'

export default function FunctionPage() {
  const { seccion = '', name = '' } = useParams()
  const sections = useSections()
  const leaf = findLeaf(sections, seccion, name)
  if (!leaf) return <NotFoundPage inShell />
  const Feature = featureFor(leaf.name) as ComponentType<FeatureProps> | undefined
  if (Feature) return <Feature leaf={leaf} />
  return (
    <div>
      <PageHeader title={leaf.label} description={leaf.path.join(' › ') || undefined} />
      <EmptyState
        icon={<Construction className="h-8 w-8" />}
        title="En construcción"
        description={`«${leaf.label}» todavía no está disponible en esta versión.`}
      />
    </div>
  )
}
