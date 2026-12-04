import { useId, useMemo, useState } from 'react'
import { formatCell } from './format'

interface Props {
  rows: Array<Record<string, unknown>>
  columns: Array<{ key: string; label: string }>
}

const MAX_BARS = 10

/** Barras horizontales del valor numérico elegido (primeras filas de la página). La tabla de abajo es la alternativa textual. */
export default function ReportChart({ rows, columns }: Props) {
  const numeric = useMemo(() => columns.slice(1).filter((c) => rows.some((r) => typeof r[c.key] === 'number')), [columns, rows])
  const [pick, setPick] = useState<string | undefined>()
  const id = useId()
  const metric = numeric.find((c) => c.key === pick) ?? numeric[0]
  const labelCol = columns[0]
  if (!metric || !labelCol) return null

  const data = rows.slice(0, MAX_BARS).map((r) => ({ label: formatCell(labelCol.key, r[labelCol.key]), value: Number(r[metric.key] ?? 0) }))
  const max = Math.max(1, ...data.map((d) => d.value))

  return (
    <section aria-labelledby={`${id}-t`} className="rounded-lg border border-line bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-t`} className="text-sm font-medium">
          {metric.label} por {labelCol.label.toLowerCase()}
        </h2>
        {numeric.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Valor</span>
            <select value={metric.key} onChange={(e) => setPick(e.target.value)} className="min-h-touch rounded border border-line bg-surface px-2">
              {numeric.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <ul role="img" aria-label={`Gráfica de ${metric.label}. Los mismos datos están en la tabla.`} className="flex flex-col gap-2">
        {data.map((d, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-2 text-sm sm:grid-cols-[minmax(0,10rem)_1fr_auto]">
            <span className="truncate" title={d.label}>
              {d.label}
            </span>
            <span className="h-3 rounded bg-subtle">
              <span className="block h-3 rounded bg-accent" style={{ width: `${Math.max(2, (d.value / max) * 100)}%` }} />
            </span>
            <span className="tabular-nums text-muted">{formatCell(metric.key, d.value)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted">
        <span aria-hidden className="inline-block h-3 w-3 rounded bg-accent" />
        {metric.label}
      </p>
    </section>
  )
}
