import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChartCard } from '../charts/ChartCard'
import { Donut, percent } from '../charts/Donut'
import { fetchDataBoard, fetchOnlineWindow } from '../api'
import { Block, Segmented, fmtInt } from './common'

const WINDOWS = [{ value: 6, label: 'Semana' }, { value: 29, label: 'Mes' }, { value: 89, label: 'Trimestre' }, { value: 181, label: 'Seis meses' }, { value: 364, label: 'Año' }]
const REFRESH_MS = 5 * 60_000

function Pie({ title, a, b, labels }: { title: string; a: number; b: number; labels: [string, string] }) {
  const total = a + b
  return (
    <ChartCard title={title} empty={total === 0} legend={[{ label: labels[0], value: `${fmtInt(a)} (${percent(a, total)})` }, { label: labels[1], value: `${fmtInt(b)} (${percent(b, total)})` }]} table={{ caption: title, head: ['Categoría', 'Cantidad'], rows: [[labels[0], fmtInt(a)], [labels[1], fmtInt(b)]] }}>
      <Donut slices={[{ label: labels[0], value: a }, { label: labels[1], value: b }]} label={title} />
    </ChartCard>
  )
}

/** Panel de datos: conexión de vehículos, usuarios y calidad del GPS; histórico en línea por ventana de tiempo. Sin selector de fechas global. */
export default function DataBoard() {
  const [win, setWin] = useState(6)
  const main = useQuery({ queryKey: ['inicio', 'dataMain'], queryFn: ({ signal }) => fetchDataBoard(signal), refetchInterval: REFRESH_MS })
  const hist = useQuery({ queryKey: ['inicio', 'onlineWindow', win], queryFn: ({ signal }) => fetchOnlineWindow(win, signal) })
  return (
    <div className="flex flex-col gap-4">
      <Block q={main} height="h-56">
        {(d) => (
          <div className="grid gap-3 md:grid-cols-3">
            <Pie title="Vehículos en línea" a={d.online} b={Math.max(0, d.vehicles - d.online)} labels={['En línea', 'Fuera de línea']} />
            <Pie title="Usuarios en línea" a={d.onlineUsers} b={Math.max(0, d.users - d.onlineUsers)} labels={['En línea', 'Fuera de línea']} />
            <Pie title="Calidad del GPS" a={Math.max(0, d.devices - d.gpsError)} b={d.gpsError} labels={['GPS bien', 'GPS con falla']} />
          </div>
        )}
      </Block>
      <div className="flex flex-col gap-2">
        <Segmented label="Periodo del histórico" value={win} onChange={setWin} options={WINDOWS} />
        <Block q={hist} height="h-56">
          {(h) => <div className="max-w-md"><Pie title="Vehículos en línea en el periodo" a={h.online} b={Math.max(0, h.total - h.online)} labels={['En línea', 'Fuera de línea']} /></div>}
        </Block>
      </div>
    </div>
  )
}
