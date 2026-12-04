import { useMemo, useState } from 'react'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { useAuth } from '../auth/store'
import type { SearchDays } from './api'
import AiBoard from './boards/AiBoard'
import DataBoard from './boards/DataBoard'
import OperationBoard from './boards/OperationBoard'
import SupervisionBoard from './boards/SupervisionBoard'
import { Segmented } from './boards/common'

type BoardId = 'operation' | 'ai' | 'data' | 'supervision'

/** Privilegio de menú de cada tablero (`isPermit` de CMSV6). Si la cuenta no trae lista de privilegios, se muestran y el CMS decide. */
const BOARDS: Array<{ id: BoardId; label: string; privilege: number; ranged: boolean }> = [
  { id: 'operation', label: 'Operación diaria', privilege: 161, ranged: true },
  { id: 'ai', label: 'Seguridad activa (AI)', privilege: 162, ranged: true },
  { id: 'data', label: 'Datos', privilege: 165, ranged: false },
  { id: 'supervision', label: 'Supervisión', privilege: 166, ranged: true },
]

const RANGES: Array<{ value: SearchDays; label: string }> = [{ value: 0, label: 'Ayer' }, { value: 6, label: 'Últimos 7 días' }, { value: 29, label: 'Últimos 30 días' }]
const PREF = 'dvr.safedashboard'

function readPref(): { board?: BoardId; days?: SearchDays } {
  try { return JSON.parse(localStorage.getItem(PREF) ?? '{}') as { board?: BoardId; days?: SearchDays } } catch { return {} }
}

/** Tablero de seguridad: pestañas por tablero, rango común (Ayer / 7 / 30 días) y estados propios por bloque. */
export default function SafeDashboardPage() {
  const privileges = useAuth((s) => s.me?.privileges)
  const visible = useMemo(() => BOARDS.filter((b) => !privileges || privileges.length === 0 || privileges.includes(b.privilege)), [privileges])
  const saved = useMemo(readPref, [])
  const [boardId, setBoard] = useState<BoardId>(visible.some((b) => b.id === saved.board) ? saved.board! : (visible[0]?.id ?? 'operation'))
  const [days, setDays] = useState<SearchDays>(RANGES.some((r) => r.value === saved.days) ? saved.days! : 0)
  const persist = (p: { board?: BoardId; days?: SearchDays }) => {
    try { localStorage.setItem(PREF, JSON.stringify({ board: boardId, days, ...p })) } catch { /* sin almacenamiento */ }
  }
  const board = visible.find((b) => b.id === boardId) ?? visible[0]

  if (!board) return <EmptyState title="Sin tableros" description="Tu cuenta no tiene permiso para ver ningún tablero de seguridad." />
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Tablero de seguridad" description="Indicadores de la operación y de la seguridad activa de tu flota." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Tableros" className="flex gap-1 overflow-x-auto">
          {visible.map((b) => (
            <button key={b.id} role="tab" aria-selected={b.id === board.id} onClick={() => { setBoard(b.id); persist({ board: b.id }) }} className={`min-h-touch whitespace-nowrap rounded px-3 text-sm font-medium ${b.id === board.id ? 'bg-accent text-accent-fg' : 'border border-line bg-surface hover:bg-subtle'}`}>
              {b.label}
            </button>
          ))}
        </div>
        {board.ranged && <Segmented label="Periodo" value={days} onChange={(v) => { setDays(v); persist({ days: v }) }} options={RANGES} />}
      </div>
      <div role="tabpanel" aria-label={board.label}>
        {board.id === 'operation' && <OperationBoard days={days} />}
        {board.id === 'ai' && <AiBoard days={days} />}
        {board.id === 'data' && <DataBoard />}
        {board.id === 'supervision' && <SupervisionBoard days={days} />}
      </div>
    </div>
  )
}
