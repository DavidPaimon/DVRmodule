import { SERIES_SHADES } from './palette'

export interface Slice {
  label: string
  value: number
}

/** Dona en SVG. Máximo 6 porciones (el resto debe agruparse antes en «Otros»). */
export function Donut({ slices, label, centerText }: { slices: Slice[]; label: string; centerText?: string }) {
  const total = slices.reduce((a, s) => a + Math.max(0, s.value), 0)
  const r = 40
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={label} className="mx-auto h-40 w-40">
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(var(--subtle))" strokeWidth="18" />
      {total > 0 &&
        slices.map((s, i) => {
          const len = (Math.max(0, s.value) / total) * c
          const el = (
            <circle key={s.label} cx="60" cy="60" r={r} fill="none" stroke={SERIES_SHADES[i % SERIES_SHADES.length]} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />
          )
          offset += len
          return el
        })}
      <text x="60" y="64" textAnchor="middle" className="fill-current text-[14px] font-semibold">{centerText ?? total.toLocaleString('es-CO')}</text>
    </svg>
  )
}

export const percent = (part: number, total: number): string => (total > 0 ? `${((part / total) * 100).toFixed(1)} %` : '0 %')
