import type { ReactNode } from 'react'

export interface KpiItem {
  label: string
  value: string
  hint?: string
}

const MAX_VISIBLE = 6

/** Tarjetas de indicadores: máximo 6 a la vista; el resto queda en «Ver más indicadores». */
export function KpiGrid({ items, label }: { items: KpiItem[]; label: string }): ReactNode {
  const shown = items.slice(0, MAX_VISIBLE)
  const rest = items.slice(MAX_VISIBLE)
  const grid = (list: KpiItem[], name: string) => (
    <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3" aria-label={name}>
      {list.map((k) => (
        <li key={k.label} className="rounded-lg border border-line bg-surface p-3">
          <p className="text-xs text-muted">{k.label}</p>
          <p className="text-2xl font-semibold tabular-nums">{k.value}</p>
          {k.hint && <p className="text-xs text-muted">{k.hint}</p>}
        </li>
      ))}
    </ul>
  )
  return (
    <div className="flex flex-col gap-2">
      {grid(shown, label)}
      {rest.length > 0 && (
        <details>
          <summary className="min-h-touch cursor-pointer py-2 text-sm text-muted">Ver más indicadores ({rest.length})</summary>
          {grid(rest, `${label}, más indicadores`)}
        </details>
      )}
    </div>
  )
}
