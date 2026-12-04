import { Link, useParams } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { PageHeader } from '../../shared/ui'
import type { SectionId } from './menuMap'
import { NotFoundPage } from '../../app/NotFoundPage'
import { useSections } from './useSections'

export default function SectionPage({ fixed }: { fixed?: SectionId }) {
  const params = useParams()
  const id = fixed ?? params.seccion
  const section = useSections().find((s) => s.id === id)
  if (!section) return <NotFoundPage inShell />

  return (
    <div>
      <PageHeader title={section.label} />
      <div className="flex flex-col gap-8">
        {section.groups.map((g, i) => (
          <section key={`${g.label}-${i}`} aria-label={g.label || section.label}>
            {g.label && <h2 className="mb-2 text-sm font-medium text-muted">{g.label}</h2>}
            <ul className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((leaf) => (
                <li key={leaf.name} className="border-b border-line">
                  <Link to={leaf.to} className="flex min-h-touch items-center justify-between gap-2 py-2 text-sm hover:text-accent">
                    <span className="min-w-0 break-words">{leaf.label}</span>
                    <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
