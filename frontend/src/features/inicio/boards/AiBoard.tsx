import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarList } from '../charts/BarList'
import { ChartCard } from '../charts/ChartCard'
import { Donut, percent } from '../charts/Donut'
import { KpiGrid } from '../charts/Kpi'
import { LineChart } from '../charts/LineChart'
import { fetchAlarmTrend, fetchCompanyArmTop, fetchDriverScoreTop, fetchHandleRate, fetchInstrument, fetchVehicleArmTop, type SearchDays } from '../api'
import { Block, Segmented, fmtDec, fmtInt } from './common'
import type { Point } from '../normalize'

const CATEGORIES = [
  { value: 0, label: 'Todas' }, { value: 1, label: 'ADAS' }, { value: 2, label: 'Conducción anormal' }, { value: 3, label: 'Punto ciego' },
  { value: 4, label: 'Conducción brusca' }, { value: 5, label: 'Posicionamiento' }, { value: 7, label: 'Detección inteligente' },
]

function Ranking({ title, q, side, setSide, unit, label, format }: { title: string; q: ReturnType<typeof useQuery<Point[]>>; side: 0 | 1; setSide: (v: 0 | 1) => void; unit: string; label: string; format?: (v: number) => string }) {
  return (
    <div className="flex flex-col gap-2">
      <Segmented label={`Orden de ${title}`} value={side} onChange={setSide} options={[{ value: 0, label: 'Peores' }, { value: 1, label: 'Mejores' }]} />
      <Block q={q} height="h-48">
        {(d) => (
          <ChartCard title={title} empty={d.length === 0} table={{ caption: title, head: [label, unit], rows: d.map((p) => [p.label, (format ?? fmtDec)(p.value)]) }}>
            <BarList data={d} label={title} format={format ?? fmtDec} />
          </ChartCard>
        )}
      </Block>
    </div>
  )
}

/** Panel de AI: alarmas de seguridad activa por categoría, tendencia por 100 km, rankings y tasa de procesamiento. */
export default function AiBoard({ days }: { days: SearchDays }) {
  const [cat, setCat] = useState(0)
  const [vSide, setVSide] = useState<0 | 1>(0)
  const [dSide, setDSide] = useState<0 | 1>(0)
  const [cSide, setCSide] = useState<0 | 1>(0)
  const [hMode, setHMode] = useState<0 | 1 | 2>(2)
  const inst = useQuery({ queryKey: ['inicio', 'instrument', days], queryFn: ({ signal }) => fetchInstrument(days, signal) })
  const trend = useQuery({ queryKey: ['inicio', 'aiTrend', days, cat], queryFn: ({ signal }) => fetchAlarmTrend(days, cat, signal) })
  const vTop = useQuery({ queryKey: ['inicio', 'vArm', days, vSide], queryFn: ({ signal }) => fetchVehicleArmTop(days, vSide, signal) })
  const dTop = useQuery({ queryKey: ['inicio', 'dScore', days, dSide], queryFn: ({ signal }) => fetchDriverScoreTop(days, dSide, signal) })
  const cTop = useQuery({ queryKey: ['inicio', 'cArm', days, cSide], queryFn: ({ signal }) => fetchCompanyArmTop(days, cSide, signal) })
  const rate = useQuery({ queryKey: ['inicio', 'handleRate', days, hMode], queryFn: ({ signal }) => fetchHandleRate(days, hMode, signal) })

  return (
    <div className="flex flex-col gap-4">
      <Block q={inst}>
        {(i) => (
          <KpiGrid
            label="Indicadores de seguridad activa"
            items={[
              { label: 'Alarmas AI en total', value: fmtInt(i.total) },
              { label: 'Seguridad activa (ADAS)', value: fmtInt(i.adas) },
              { label: 'Conducción anormal', value: fmtInt(i.dsm) },
              { label: 'Punto ciego', value: fmtInt(i.bsd) },
              { label: 'Alarmas sin procesar, últimos 7 días', value: fmtInt(i.unhandled) },
              { label: 'Tasa de alarmas procesadas, últimos 7 días', value: `${fmtDec(i.handleRate)} %` },
              { label: 'Conducción brusca', value: fmtInt(i.fierce) },
              { label: 'Posicionamiento satelital', value: fmtInt(i.gnss) },
              { label: 'Detección inteligente', value: fmtInt(i.smart) },
              { label: 'Vehículos', value: fmtInt(i.vehicles) },
              { label: 'Certificados electrónicos vencidos', value: fmtInt(i.expiry) },
              { label: 'Educación de seguridad pendiente (conductores)', value: fmtInt(i.drivers) },
            ]}
          />
        )}
      </Block>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">Categoría de alarma
          <select className="min-h-touch rounded border border-line bg-surface px-3 text-base" value={cat} onChange={(e) => setCat(Number(e.target.value))}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Block q={trend} height="h-56">
          {(t) => (
            <ChartCard title="Alarmas por cada 100 km" empty={t.series.length === 0} legend={t.series.map((s) => ({ label: s.label }))} table={{ caption: 'Alarmas por cada 100 km', head: ['Día', ...t.series.map((s) => s.label)], rows: t.days.map((d, i) => [d, ...t.series.map((s) => fmtDec(s.values[i] ?? 0))]) }}>
              <LineChart categories={t.days} series={t.series} label="Alarmas por cada 100 km" format={fmtDec} />
            </ChartCard>
          )}
        </Block>
        <Block q={trend} height="h-56">
          {(t) => {
            const total = t.distribution.reduce((a, s) => a + s.value, 0)
            return (
              <ChartCard title="Reparto de alarmas por tipo" empty={total === 0} legend={t.distribution.map((s) => ({ label: s.label, value: percent(s.value, total) }))} table={{ caption: 'Reparto de alarmas por tipo', head: ['Tipo', 'Alarmas por 100 km'], rows: t.distribution.map((s) => [s.label, fmtDec(s.value)]) }}>
                <Donut slices={t.distribution} label="Reparto de alarmas por tipo" centerText={fmtDec(total)} />
              </ChartCard>
            )
          }}
        </Block>
        <Ranking title="Vehículos: alarmas por 100 km" q={vTop} side={vSide} setSide={setVSide} unit="Alarmas por 100 km" label="Placa" />
        <Ranking title="Conductores: puntaje" q={dTop} side={dSide} setSide={setDSide} unit="Puntaje" label="Conductor" />
        <Ranking title="Empresas: alarmas por 100 km" q={cTop} side={cSide} setSide={setCSide} unit="Alarmas por 100 km" label="Empresa" />
        <div className="flex flex-col gap-2">
          <Segmented label="Vista de la tasa de procesamiento" value={hMode} onChange={setHMode} options={[{ value: 2, label: 'Tasa' }, { value: 1, label: 'Procesadas' }, { value: 0, label: 'Sin procesar' }]} />
          <Block q={rate} height="h-56">
            {(r) => {
              const series =
                hMode === 2
                  ? [{ label: 'Tasa de procesamiento (%)', values: r.map((p) => p.rate) }]
                  : hMode === 1
                    ? [{ label: 'Procesadas a tiempo', values: r.map((p) => p.normal) }, { label: 'Procesadas fuera de tiempo', values: r.map((p) => p.timeout) }]
                    : [{ label: 'Sin procesar', values: r.map((p) => p.unhandled) }]
              return (
                <ChartCard title="Procesamiento de alarmas" empty={r.length === 0} legend={series.map((s) => ({ label: s.label }))} table={{ caption: 'Procesamiento de alarmas', head: ['Día', 'Alarmas', 'Procesadas', 'A tiempo', 'Fuera de tiempo', 'Sin procesar', 'Tasa (%)'], rows: r.map((p) => [p.day, fmtInt(p.alarms), fmtInt(p.handled), fmtInt(p.normal), fmtInt(p.timeout), fmtInt(p.unhandled), fmtDec(p.rate)]) }}>
                  <LineChart categories={r.map((p) => p.day)} series={series} label="Procesamiento de alarmas" />
                </ChartCard>
              )
            }}
          </Block>
        </div>
      </div>
    </div>
  )
}
