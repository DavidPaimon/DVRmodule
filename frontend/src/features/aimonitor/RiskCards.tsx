import type { RiskCardId, RiskCounts } from './engine'
import { CARD_INFO, type CardPrefs } from './prefs'

export function RiskCards({ prefs, counts, onOpen }: { prefs: CardPrefs; counts: Record<RiskCardId, RiskCounts>; onOpen: (id: RiskCardId) => void }) {
  const shown = prefs.order.filter((id) => !prefs.hidden.includes(id))
  if (shown.length === 0) return null
  return (
    <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Resumen de riesgo">
      {shown.map((id) => {
        const info = CARD_INFO[id]
        const c = counts[id]
        return (
          <li key={id}>
            <button type="button" onClick={() => onOpen(id)} className="flex min-h-touch w-full flex-col items-start gap-0.5 rounded-lg border border-line bg-surface p-3 text-left hover:border-accent" aria-label={`${info.title}: ${c.current}. Ver clasificación`}>
              <span className="text-xs text-muted">{info.title}</span>
              <span className="text-2xl font-semibold tabular-nums">{c.current}</span>
              <span className="text-xs text-muted">{info.today}: <span className="tabular-nums">{c.today}</span></span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
