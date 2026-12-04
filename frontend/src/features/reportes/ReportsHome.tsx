import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Search } from 'lucide-react'
import { normalize } from '../../shared/lib/normalize'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { useSections } from '../navigation/useSections'
import { reportByName } from './catalog'

/** Portada de la sección Reportes: buscador y reportes agrupados como en el menú. */
export default function ReportsHome() {
  const section = useSections().find((s) => s.id === 'reportes')
  const [q, setQ] = useState('')
  const groups = useMemo(() => {
    const n = normalize(q)
    return (section?.groups ?? [])
      .map((g) => ({
        ...g,
        items: g.items.filter((l) => !n || normalize(`${l.label} ${g.label}`).includes(n)),
      }))
      .filter((g) => g.items.length > 0)
  }, [section, q])
  const total = section?.leaves.length ?? 0
  const shown = groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <div>
      <PageHeader title="Reportes" description={`${total} reportes disponibles para tu cuenta.`} />
      <label className="relative mb-6 block max-w-xl">
        <span className="sr-only">Buscar un reporte</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar un reporte, por ejemplo «kilometraje»"
          className="min-h-touch w-full rounded border border-line bg-surface pl-9 pr-3 text-base"
        />
      </label>
      <p aria-live="polite" className="sr-only">
        {shown} resultados
      </p>
      {groups.length === 0 ? (
        <EmptyState icon={<Search className="h-8 w-8" />} title="Ningún reporte coincide" description="Prueba con otra palabra, como «alarmas», «conexión» o «combustible»." />
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((g, i) => (
            <section key={`${g.label}-${i}`} aria-label={g.label || 'Reportes'}>
              {g.label && <h2 className="mb-2 break-words text-sm font-medium text-muted">{g.label}</h2>}
              <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
                {g.items.map((leaf) => {
                  const def = reportByName(leaf.name)
                  return (
                    <li key={leaf.name} className="min-w-0 border-b border-line">
                      <Link to={leaf.to} className="flex min-h-touch items-center justify-between gap-2 py-2 text-sm hover:text-accent">
                        <span className="min-w-0 break-words">
                          {leaf.label}
                          {def?.china && <span className="ml-2 text-xs text-muted">(China)</span>}
                          {def?.kind === 'pending' && <span className="ml-2 text-xs text-muted">(pronto)</span>}
                        </span>
                        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
