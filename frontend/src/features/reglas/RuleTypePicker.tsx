import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Input } from '../../shared/ui'
import { GROUPS, matchesQuery, type RuleType } from './ruleTypes'

interface Props {
  types: RuleType[]
  onPick: (t: RuleType) => void
}

/** Lista de tipos de regla agrupados por categoría, con buscador. */
export function RuleTypePicker({ types, onPick }: Props) {
  const [q, setQ] = useState('')
  const visible = types.filter((t) => matchesQuery(t, q))
  return (
    <div className="flex flex-col gap-4">
      <Input label="Buscar tipo de regla" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Velocidad, fatiga, zona…" />
      {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">Ningún tipo coincide con «{q}».</p>}
      {GROUPS.map((g) => {
        const items = visible.filter((t) => t.group === g.id)
        if (items.length === 0) return null
        return (
          <section key={g.id} aria-label={g.label}>
            <h3 className="mb-1 text-sm font-medium text-muted">{g.label}</h3>
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {items.map((t) => (
                <li key={t.id} className="border-b border-line">
                  <button type="button" onClick={() => onPick(t)} className="flex min-h-touch w-full items-center justify-between gap-2 py-2 text-left text-sm hover:text-accent">
                    <span className="min-w-0 break-words">{t.name}</span>
                    <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
