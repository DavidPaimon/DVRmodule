import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'

/** Todas las gráficas viven aquí para cargarse en un solo chunk diferido. */
const ACCENT = 'rgb(var(--accent))'
const MUTED = 'rgb(var(--muted))'
const PALETTE = ['rgb(var(--accent))', 'rgb(var(--success))', 'rgb(var(--warning))', 'rgb(var(--danger))', 'rgb(var(--muted))']

export interface Datum {
  name: string
  value: number
}

export function BarSummary({ data, label, unit }: { data: Datum[]; label: string; unit?: string }) {
  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 12 }} width={40} />
          <Tooltip formatter={(v) => [String(v) + (unit ? ` ${unit}` : ''), label]} />
          <Bar dataKey="value" name={label} fill={ACCENT} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function PieSummary({ data, label }: { data: Datum[]; label: string }) {
  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" outerRadius="75%">
            {data.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export interface RadarDatum {
  dimension: string
  value: number
}

export function RadarSummary({ data, label }: { data: RadarDatum[]; label: string }) {
  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke="rgb(var(--line))" />
          <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 12 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
          <Radar name="Puntaje" dataKey="value" stroke={ACCENT} fill={ACCENT} fillOpacity={0.3} />
          <Tooltip />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

export interface TrendDatum {
  name: string
  value: number
  compare?: number
}

export function TrendSummary({ data, label, compareLabel }: { data: TrendDatum[]; label: string; compareLabel?: string }) {
  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 12 }} width={40} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="value" name={label} stroke={ACCENT} dot={false} />
          {compareLabel && <Line type="monotone" dataKey="compare" name={compareLabel} stroke={MUTED} strokeDasharray="4 4" dot={false} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
