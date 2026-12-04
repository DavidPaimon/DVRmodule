export interface BarDatum {
  label: string
  value: number
}

/** Barras horizontales con el valor escrito en cada una (no depende del color ni del hover). */
export function BarList({ data, format = (v) => v.toLocaleString('es-CO'), label }: { data: BarDatum[]; format?: (v: number) => string; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 0)
  return (
    <ul className="flex flex-col gap-1.5" aria-label={label}>
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(4rem,8rem)_1fr_auto] items-center gap-2 text-xs">
          <span className="truncate" title={d.label}>{d.label}</span>
          <span className="h-3 rounded bg-subtle" aria-hidden>
            <span className="block h-3 rounded bg-accent" style={{ width: `${max > 0 ? Math.max(2, (d.value / max) * 100) : 0}%` }} />
          </span>
          <span className="tabular-nums">{format(d.value)}</span>
        </li>
      ))}
    </ul>
  )
}
