import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ErrorState, Skeleton } from '../../../shared/ui'
import { cmsRead, errorText } from '../engine/api'
import { SettingsPage } from '../engine/SettingsPage'
import type { SettingsScreen, Values } from '../engine/types'
import { ServerScoped } from './ServerScoped'

const A = 'StandardServerAction_serverStorageConfigInfo'

interface Disk {
  DISK: string
  ENABLE: number | string
  allRoom?: number
  usedRoom?: number
  residual?: number
}

const str = (v: unknown) => String(v ?? '')

function screenFor(idno: string, disks: Disk[]): SettingsScreen {
  return {
    kind: 'settings',
    id: `almacenamiento-${idno}`,
    group: 'servidores',
    title: 'Configuración de almacenamiento',
    load: {
      action: A,
      params: { getUrl: 38, idno },
      pick: (raw): Values => ({
        ...raw,
        DISKS: ((raw.DISKLIST as Disk[] | undefined) ?? []).filter((d) => Number(d.ENABLE) === 1).map((d) => d.DISK).join(','),
      }),
    },
    sections: [
      {
        id: 'almacenamiento',
        title: 'Discos, grabación y descargas',
        description: 'Se lee y se escribe en el servidor de almacenamiento o de medios; debe estar en línea.',
        fields: [
          { key: 'DISKS', label: 'Discos usados para grabar', type: 'multi', options: disks.map((d) => ({ value: d.DISK, label: `${d.DISK}${d.allRoom !== undefined ? ` — ${d.residual ?? '?'} MB libres de ${d.allRoom} MB` : ''}` })) },
          { key: 'AUTODELFLAG', label: 'Cuando falta espacio', type: 'select', required: true, options: [{ value: '0', label: 'Detener la grabación' }, { value: '1', label: 'Sobrescribir el archivo actual' }] },
          { key: 'RETAINSIZE', label: 'Espacio reservado', type: 'number', unit: 'MB', min: 0 },
          { key: 'DISKWARNSIZE', label: 'Espacio de advertencia', type: 'number', unit: 'MB', min: 0 },
          { key: 'DAYNORMAL', label: 'Conservar video normal', type: 'number', unit: 'días', min: 15, max: 730, required: true },
          { key: 'DAYALARM', label: 'Conservar video de alarma', type: 'number', unit: 'días', min: 183, max: 730, required: true },
          { key: 'DOWNTASK', label: 'Descargas simultáneas', type: 'number', min: 1 },
          { key: 'SPLITTIME', label: 'Duración de cada archivo', type: 'select', required: true, options: ['15', '30', '45', '60'].map((m) => ({ value: m, label: `${m} min` })) },
          { key: 'DISKWARNFLAG', label: 'Indicador de advertencia de disco', type: 'text', showIf: () => false },
        ],
        save: {
          action: A,
          confirm: 'Los cambios se aplican en el servidor de almacenamiento. Si reduces los días de retención se borrarán videos antiguos. ¿Guardar?',
          build: (v) => {
            const on = new Set(str(v.DISKS).split(',').filter(Boolean))
            return {
              getUrl: 40,
              idno,
              AUTODELFLAG: str(v.AUTODELFLAG),
              DAYALARM: str(v.DAYALARM),
              DAYNORMAL: str(v.DAYNORMAL),
              DISKLIST: disks.map((d) => ({ DISK: d.DISK, ENABLE: on.has(d.DISK) ? 1 : 0 })),
              DISKWARNFLAG: str(v.DISKWARNFLAG),
              DISKWARNSIZE: str(v.DISKWARNSIZE),
              DOWNTASK: str(v.DOWNTASK),
              RETAINSIZE: str(v.RETAINSIZE),
              SPLITTIME: str(v.SPLITTIME),
            }
          },
        },
      },
    ],
  }
}

function Config({ idno }: { idno: string }) {
  const q = useQuery({
    queryKey: ['sistema', 'almacenamiento-discos', idno],
    queryFn: async ({ signal }) => ((await cmsRead<{ DISKLIST?: Disk[] }>(A, { getUrl: 38, idno }, signal)).DISKLIST ?? []),
    staleTime: 0,
  })
  const screen = useMemo(() => (q.data ? screenFor(idno, q.data) : null), [q.data, idno])
  if (q.isPending) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState title="No pudimos leer la configuración" message={errorText(q.error, 'El servidor debe estar en línea.')} onRetry={() => void q.refetch()} />
  return screen ? <SettingsPage screen={screen} /> : null
}

export function StorageConfigScreen() {
  return <ServerScoped types={[5, 3]} valueKey="idno">{(idno) => <Config key={idno} idno={idno} />}</ServerScoped>
}
