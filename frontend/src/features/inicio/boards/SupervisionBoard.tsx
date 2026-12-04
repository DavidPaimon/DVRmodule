import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarList } from '../charts/BarList'
import { ChartCard } from '../charts/ChartCard'
import { KpiGrid } from '../charts/Kpi'
import { fetchKeyAlarms, fetchSupervision, type SearchDays } from '../api'
import { regionStats, sumAlarms } from '../normalize'
import { Block, fmtDec, fmtInt } from './common'

/** Panel de supervisión: redes de vehículos, conexión por región y alarmas clave por empresa. */
export default function SupervisionBoard({ days }: { days: SearchDays }) {
  const board = useQuery({ queryKey: ['inicio', 'supervision', days], queryFn: ({ signal }) => fetchSupervision(days, signal) })
  const keys = useQuery({ queryKey: ['inicio', 'keyAlarms'], queryFn: ({ signal }) => fetchKeyAlarms(signal), staleTime: 10 * 60_000 })
  const keyIds = useMemo(() => keys.data ?? [], [keys.data])
  return (
    <Block q={board} height="h-64">
      {(b) => {
        const regions = regionStats(b, keyIds)
        const vehicles = b.companies.reduce((a, c) => a + c.vehicles, 0)
        const online = b.companies.reduce((a, c) => a + c.online, 0)
        const alarms = b.companies.reduce((a, c) => a + sumAlarms(c.alarms, keyIds), 0)
        const handled = b.companies.reduce((a, c) => a + sumAlarms(c.handled, keyIds), 0)
        const topCompanies = b.companies.map((c) => ({ name: c.name, alarms: sumAlarms(c.alarms, keyIds), vehicles: c.vehicles, online: c.online })).sort((a, c) => c.alarms - a.alarms).slice(0, 3)
        return (
          <div className="flex flex-col gap-4">
            <KpiGrid
              label="Indicadores de supervisión"
              items={[
                { label: 'Vehículos con acceso a la red', value: fmtInt(vehicles) },
                { label: 'Vehículos en línea', value: fmtInt(online) },
                { label: 'Empresas', value: fmtInt(b.totalCompanies) },
                { label: 'Alarmas clave', value: fmtInt(alarms), hint: `Procesadas: ${fmtInt(handled)} (${alarms > 0 ? fmtDec((handled / alarms) * 100) : '0,00'} %)` },
                ...(b.isAdmin ? [{ label: 'Plataformas inferiores', value: fmtInt(b.lowerPlatform) }] : []),
                { label: 'Pasajeros / Peligrosos / Carga / Otros', value: [fmtInt(b.companies.reduce((a, c) => a + c.passenger, 0)), fmtInt(b.companies.reduce((a, c) => a + c.danger, 0)), fmtInt(b.companies.reduce((a, c) => a + c.freight, 0)), fmtInt(b.companies.reduce((a, c) => a + c.other, 0))].join(' / ') },
              ]}
            />
            <div className="grid gap-3 lg:grid-cols-2">
              <ChartCard title="Vehículos por región" empty={regions.length === 0} table={{ caption: 'Vehículos por región', head: ['Región', 'Con acceso', 'En línea'], rows: regions.map((r) => [r.region, fmtInt(r.vehicles), fmtInt(r.online)]) }}>
                <BarList data={regions.map((r) => ({ label: r.region, value: r.vehicles }))} label="Vehículos por región" />
              </ChartCard>
              <ChartCard title="Tasa de conexión por región (%)" empty={regions.length === 0} table={{ caption: 'Tasa de conexión por región', head: ['Región', 'Tasa (%)'], rows: regions.map((r) => [r.region, fmtDec(r.rate)]) }}>
                <BarList data={regions.map((r) => ({ label: r.region, value: r.rate }))} label="Tasa de conexión por región" format={fmtDec} />
              </ChartCard>
              <ChartCard title="Alarmas clave por región" empty={regions.every((r) => r.keyAlarms === 0)} table={{ caption: 'Alarmas clave por región', head: ['Región', 'Alarmas'], rows: regions.map((r) => [r.region, fmtInt(r.keyAlarms)]) }}>
                <BarList data={regions.map((r) => ({ label: r.region, value: r.keyAlarms }))} label="Alarmas clave por región" />
              </ChartCard>
              <ChartCard title="Las 3 empresas con más alarmas clave" empty={topCompanies.length === 0} table={{ caption: 'Empresas con más alarmas clave', head: ['Empresa', 'Alarmas', 'Con acceso / en línea'], rows: topCompanies.map((c) => [c.name, fmtInt(c.alarms), `${fmtInt(c.vehicles)} / ${fmtInt(c.online)}`]) }}>
                <BarList data={topCompanies.map((c) => ({ label: c.name, value: c.alarms }))} label="Empresas con más alarmas clave" />
              </ChartCard>
            </div>
          </div>
        )
      }}
    </Block>
  )
}
