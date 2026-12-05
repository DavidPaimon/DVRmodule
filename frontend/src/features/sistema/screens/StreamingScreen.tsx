import { useMemo } from 'react'
import { ListScreen } from '../engine/ListScreen'
import type { ListDef } from '../engine/types'
import { ServerScoped } from './ServerScoped'

const ymd = (r: Record<string, unknown>, k: string) => String(r[k] ?? '—')

function def(serverIdNo: string): ListDef {
  return {
    transport: 'rest',
    action: 'server/stream/vehicle/info',
    params: { serverIdNo },
    idKey: 'vehicleId',
    nameKey: 'vehicleNo',
    noun: 'transmisión',
    pollMs: 15_000,
    columns: [
      { key: 'vehicleNo', header: 'Placa' },
      { key: 'channel', header: 'Canal' },
      { key: 'streamType', header: 'Tipo de secuencia' },
      { key: 'setupTime', header: 'Inicio', render: (r) => ymd(r, 'setupTime') },
      { key: 'previewTime', header: 'Tiempo de vista previa (s)' },
      { key: 'mediaStatus', header: 'Estado' },
      { key: 'usedFlow', header: 'Flujo (MB)' },
    ],
    child: {
      label: 'Ver usuarios',
      def: (row) => ({
        transport: 'rest',
        action: 'server/stream/user/info',
        params: { serverIdNo, channel: String(row.channel ?? ''), vehicleId: String(row.vehicleId ?? '') },
        idKey: 'userAccount',
        nameKey: 'userName',
        noun: 'usuario conectado',
        columns: [
          { key: 'clientType', header: 'Tipo de cliente' },
          { key: 'userName', header: 'Nombre' },
          { key: 'userAccount', header: 'Cuenta' },
          { key: 'previewTime', header: 'Tiempo de vista previa (s)' },
          { key: 'usedFlow', header: 'Flujo (MB)' },
        ],
      }),
    },
  }
}

export function StreamingScreen() {
  return <ServerScoped types={[3]} valueKey="idno">{(idno) => <Stream key={idno} idno={idno} />}</ServerScoped>
}

function Stream({ idno }: { idno: string }) {
  const d = useMemo(() => def(idno), [idno])
  return <ListScreen def={d} />
}
