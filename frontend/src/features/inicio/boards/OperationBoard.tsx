import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarList } from '../charts/BarList'
import { ChartCard } from '../charts/ChartCard'
import { Donut, percent } from '../charts/Donut'
import { KpiGrid } from '../charts/Kpi'
import { LineChart } from '../charts/LineChart'
import { fetchBasicPanel, fetchMileageTop, fetchSummary, fetchVehicleAlarmTop, fetchWorkTimeTop, type SearchDays } from '../api'
import { Block, MoreCharts, Segmented, fmtDec, fmtInt } from './common'
import type { Point } from '../normalize'

const SUMMARY_REFRESH_MS = 3 * 60_000

function TopChart({ title, data, format, unit }: { title: string; data: Point[]; format?: (v: number) => string; unit: string }) {
  return (
    <ChartCard title={title} empty={data.length === 0} table={{ caption: title, head: ['Vehículo', unit], rows: data.map((d) => [d.label, (format ?? fmtInt)(d.value)]) }}>
      <BarList data={data} format={format} label={title} />
    </ChartCard>
  )
}

/** Panel de control diario: indicadores generales, estado de la flota, tendencias y rankings de vehículos. */
export default function OperationBoard({ days }: { days: SearchDays }) {
  const [alarmSide, setAlarmSide] = useState<0 | 1>(0)
  const [kmSide, setKmSide] = useState<0 | 1>(0)
  const [workSide, setWorkSide] = useState<0 | 1>(0)
  const summary = useQuery({ queryKey: ['inicio', 'summary', days], queryFn: ({ signal }) => fetchSummary(days, signal), refetchInterval: SUMMARY_REFRESH_MS })
  const basic = useQuery({ queryKey: ['inicio', 'basic', days], queryFn: ({ signal }) => fetchBasicPanel(days, signal) })
  const alarmTop = useQuery({ queryKey: ['inicio', 'alarmTop', days, alarmSide], queryFn: ({ signal }) => fetchVehicleAlarmTop(days, alarmSide, signal) })
  const kmTop = useQuery({ queryKey: ['inicio', 'kmTop', days, kmSide], queryFn: ({ signal }) => fetchMileageTop(days, kmSide, signal) })
  const workTop = useQuery({ queryKey: ['inicio', 'workTop', days, workSide], queryFn: ({ signal }) => fetchWorkTimeTop(days, workSide, signal) })

  const status = (
    <Block q={basic} height="h-56">
      {(b) => {
        const total = b.status.reduce((a, s) => a + s.value, 0)
        return (
          <ChartCard title="Estado de la flota" empty={total === 0} legend={b.status.map((s) => ({ label: s.label, value: `${fmtInt(s.value)} (${percent(s.value, total)})` }))} table={{ caption: 'Estado de la flota', head: ['Estado', 'Vehículos'], rows: b.status.map((s) => [s.label, fmtInt(s.value)]) }}>
            <Donut slices={b.status} label="Estado de la flota" />
          </ChartCard>
        )
      }}
    </Block>
  )
  const trend = (title: string, key: 'onlineTrend' | 'alarmTrend', unit: string) => (
    <Block q={basic} height="h-56">
      {(b) => (
        <ChartCard title={title} empty={b[key].length === 0} table={{ caption: title, head: ['Día', unit], rows: b[key].map((p) => [p.label, fmtInt(p.value)]) }}>
          <LineChart categories={b[key].map((p) => p.label)} series={[{ label: unit, values: b[key].map((p) => p.value) }]} label={title} />
        </ChartCard>
      )}
    </Block>
  )
  const top = (title: string, q: typeof alarmTop, side: 0 | 1, setSide: (v: 0 | 1) => void, opts: [string, string], unit: string, format?: (v: number) => string) => (
    <div className="flex flex-col gap-2">
      <Segmented label={`Orden de ${title}`} value={side} onChange={setSide} options={[{ value: 0, label: opts[0] }, { value: 1, label: opts[1] }]} />
      <Block q={q} height="h-48">{(d) => <TopChart title={title} data={d} format={format} unit={unit} />}</Block>
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <Block q={summary}>
        {(s) => (
          <KpiGrid
            label="Indicadores de la flota"
            items={[
              { label: 'Vehículos', value: fmtInt(s.vehicles) },
              { label: 'Vehículos en línea', value: fmtInt(s.online), hint: percent(s.online, s.vehicles) },
              { label: 'En línea hoy', value: fmtInt(s.todayOnline) },
              { label: 'Con alarma ahora', value: fmtInt(s.alarmVehicles) },
              { label: 'Kilometraje promedio (km por día)', value: fmtDec(s.mileage) },
              { label: 'Tiempo promedio (horas por día)', value: fmtDec(s.workHours) },
              { label: 'Empresas', value: fmtInt(s.companies) },
              { label: 'Conductores', value: fmtInt(s.drivers) },
            ]}
          />
        )}
      </Block>
      <div className="grid gap-3 lg:grid-cols-2">
        {status}
        {trend('Vehículos en línea por día', 'onlineTrend', 'Vehículos en línea')}
        {top('Vehículos con más alarmas', alarmTop, alarmSide, setAlarmSide, ['Más alarmas', 'Menos alarmas'], 'Alarmas')}
        {top('Kilometraje por vehículo', kmTop, kmSide, setKmSide, ['Más kilómetros', 'Menos kilómetros'], 'Kilómetros', fmtDec)}
        <Block q={basic} height="h-56">
          {(b) => {
            const total = b.alarmDistribution.reduce((a, s) => a + s.value, 0)
            return (
              <ChartCard title="Distribución de alarmas" empty={total === 0} legend={b.alarmDistribution.filter((s) => s.value > 0).slice(0, 6).map((s) => ({ label: s.label, value: fmtInt(s.value) }))} table={{ caption: 'Distribución de alarmas', head: ['Tipo', 'Alarmas'], rows: b.alarmDistribution.map((s) => [s.label, fmtInt(s.value)]) }}>
                <Donut slices={b.alarmDistribution.filter((s) => s.value > 0).slice(0, 6)} label="Distribución de alarmas" />
              </ChartCard>
            )
          }}
        </Block>
        {trend('Alarmas por día', 'alarmTrend', 'Alarmas')}
      </div>
      <MoreCharts>{top('Horas de conducción por vehículo', workTop, workSide, setWorkSide, ['Más horas', 'Menos horas'], 'Horas', fmtDec)}</MoreCharts>
    </div>
  )
}
