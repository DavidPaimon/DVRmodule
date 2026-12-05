import { useMemo, useState } from 'react'
import { Button, Input } from '../../../shared/ui'
import { ListScreen } from '../engine/ListScreen'
import type { ListDef } from '../engine/types'

const today = () => new Date().toLocaleDateString('en-CA')
const MAX_DAYS = 31

export function LogsScreen() {
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [applied, setApplied] = useState({ from: today(), to: today() })
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000
  const error = !from || !to ? 'Elige las dos fechas.' : days < 0 ? 'La fecha inicial no puede ser posterior a la final.' : days > MAX_DAYS ? `Consulta como máximo ${MAX_DAYS} días a la vez.` : undefined

  const def: ListDef = useMemo(
    () => ({
      action: 'StandardUserLogAction_query',
      params: { begintime: `${applied.from} 00:00:00`, endtime: `${applied.to} 23:59:59`, userId: 0, selCompanyId: 0, objectType: 0, mainType: '1,9', type: 'operating', page: 1, rp: 200 },
      idKey: '_row',
      nameKey: 'account',
      noun: 'registros',
      columns: [
        { key: 'logtime', header: 'Fecha y hora' },
        { key: 'account', header: 'Cuenta' },
        { key: 'name', header: 'Nombre' },
        { key: 'company', header: 'Empresa' },
        { key: 'type', header: 'Tipo' },
        { key: 'content', header: 'Descripción' },
      ],
    }),
    [applied],
  )

  return (
    <div className="flex flex-col gap-4">
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          if (!error) setApplied({ from, to })
        }}
      >
        <Input label="Desde" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Hasta" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} error={error} hint={`Hasta ${MAX_DAYS} días por consulta.`} />
        <Button type="submit" disabled={Boolean(error)}>
          Buscar registros
        </Button>
      </form>
      <ListScreen def={def} />
    </div>
  )
}
