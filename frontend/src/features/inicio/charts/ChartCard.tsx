import type { ReactNode } from 'react'
import { SERIES_SHADES } from './palette'

export interface LegendItem {
  label: string
  value?: string
}

export interface ChartTable {
  caption: string
  head: string[]
  rows: Array<Array<string | number>>
}

/** Marco de una gráfica: título, leyenda con valores y tabla alternativa (siempre accesible; visible bajo «Ver tabla»). */
export function ChartCard({ title, legend, table, actions, children, empty }: { title: string; legend?: LegendItem[]; table: ChartTable; actions?: ReactNode; children: ReactNode; empty?: boolean }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2 rounded-lg border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {actions}
      </div>
      {empty ? <p className="py-8 text-center text-sm text-muted">Sin datos para este periodo.</p> : <div className="min-w-0">{children}</div>}
      {legend && legend.length > 0 && !empty && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Leyenda">
          {legend.map((l, i) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SERIES_SHADES[i % SERIES_SHADES.length] }} />
              {l.label}{l.value !== undefined && <span className="text-muted tabular-nums"> {l.value}</span>}
            </li>
          ))}
        </ul>
      )}
      <details className="text-xs">
        <summary className="min-h-touch cursor-pointer py-2 text-muted">Ver tabla de datos</summary>
        <div className="overflow-x-auto">
          <table className="w-full">
            <caption className="sr-only">{table.caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-muted">{table.head.map((h) => <th key={h} scope="col" className="py-1 pr-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">{r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="py-1 pr-3 text-left font-normal">{c}</th> : <td key={j} className="py-1 pr-3 tabular-nums">{c}</td>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
