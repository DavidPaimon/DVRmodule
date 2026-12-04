import { SERIES_DASH, SERIES_SHADES } from './palette'

export interface LineSeries {
  label: string
  values: number[]
}

/** Líneas en SVG con eje X por categorías. Cada serie lleva un trazo distinto (continuo, rayas...) además del tono. */
export function LineChart({ categories, series, label, format = (v) => v.toLocaleString('es-CO') }: { categories: string[]; series: LineSeries[]; label: string; format?: (v: number) => string }) {
  const W = 320
  const H = 140
  const pad = { l: 34, r: 8, t: 8, b: 20 }
  const all = series.flatMap((s) => s.values)
  const max = Math.max(...all, 0) || 1
  const n = categories.length
  const x = (i: number) => pad.l + (n <= 1 ? (W - pad.l - pad.r) / 2 : (i / (n - 1)) * (W - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b)
  const ticks = n <= 6 ? categories.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="rgb(var(--line))" />
      <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="rgb(var(--line))" />
      <text x={pad.l - 4} y={pad.t + 8} textAnchor="end" className="fill-current text-[9px]">{format(max)}</text>
      <text x={pad.l - 4} y={H - pad.b} textAnchor="end" className="fill-current text-[9px]">0</text>
      {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-current text-[9px]">{categories[i]}</text>)}
      {series.map((s, k) => (
        <g key={s.label}>
          <polyline fill="none" stroke={SERIES_SHADES[k % SERIES_SHADES.length]} strokeWidth="2" strokeDasharray={SERIES_DASH[k % SERIES_DASH.length]} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          {s.values.length <= 40 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2" fill={SERIES_SHADES[k % SERIES_SHADES.length]} />)}
        </g>
      ))}
    </svg>
  )
}
