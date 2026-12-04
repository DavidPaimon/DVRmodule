import { useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { CheckCircle2, Eye, MapPin, Pencil } from 'lucide-react'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { IconButton } from '../../../../shared/ui/IconButton'
import { cn } from '../../../../shared/lib/cn'
import { endTime, infoText, limitAndSpeed, position, startTime, typeLabel } from '../present'
import { COLUMNS } from '../columns'
import type { AlarmRow, MainCategory } from '../types'

function cell(col: string, r: AlarmRow): string {
  const e = r.last
  switch (col) {
    case 'company':
      return r.company
    case 'plate':
      return r.plate
    case 'total':
      return `${r.armSumHandled}/${r.armSum}`
    case 'type':
      return typeLabel(e).text
    case 'desc':
      return infoText(e)
    case 'start':
      return startTime(e)
    case 'end':
      return e.end ? endTime(e) : ''
    case 'speed':
      return limitAndSpeed(e)
    case 'driver':
      return r.driver
    case 'beginPos':
      return position(e, 'start')
    case 'endPos':
      return position(e, 'end')
    default:
      return ''
  }
}

export interface AlarmTableProps {
  rows: AlarmRow[]
  main: MainCategory
  hidden: ReadonlySet<string>
  selected: ReadonlySet<string>
  onToggle: (key: string) => void
  onToggleAll: (on: boolean) => void
  onDetail: (row: AlarmRow) => void
  onHandle?: (row: AlarmRow) => void
  onLocate: (row: AlarmRow) => void
  isMobile: boolean
}

const ROW_H = 44
const CARD_H = 112

/** Tabla virtualizada (PC) o tarjetas (móvil). Una fila por vehículo con su última alarma y contadores. */
export function AlarmTable({ rows, main, hidden, selected, onToggle, onToggleAll, onDetail, onHandle, onLocate, isMobile }: AlarmTableProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => scroller.current, estimateSize: () => (isMobile ? CARD_H : ROW_H), overscan: 8 })
  const cols = COLUMNS.filter((c) => (!c.only || c.only === main) && !hidden.has(c.id))
  const grid = `44px 44px ${onHandle ? '44px ' : ''}${cols.map((c) => `${c.width}px`).join(' ')}`
  const width = 44 * (onHandle ? 3 : 2) + cols.reduce((s, c) => s + c.width, 0)
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.key))

  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-auto" data-testid="alarm-scroller">
      {!isMobile && (
        <div role="row" className="sticky top-0 z-10 grid border-b border-line bg-subtle text-sm font-medium" style={{ gridTemplateColumns: grid, width }}>
          <div className="flex items-center justify-center">
            <Checkbox label="" aria-label="Elegir todas las filas" checked={allOn} onChange={(e) => onToggleAll(e.target.checked)} className="justify-center" />
          </div>
          <div className="px-1 py-2">
            <span className="sr-only">Detalle</span>
          </div>
          {onHandle && (
            <div className="px-1 py-2">
              <span className="sr-only">Atender</span>
            </div>
          )}
          {cols.map((c) => (
            <div key={c.id} className="truncate px-2 py-2">
              {c.label}
            </div>
          ))}
        </div>
      )}
      <div style={{ height: v.getTotalSize(), width: isMobile ? undefined : width, position: 'relative' }} role={isMobile ? 'list' : 'rowgroup'}>
        {v.getVirtualItems().map((vi) => {
          const r = rows[vi.index] as AlarmRow
          const pending = r.armSum - r.armSumHandled
          const style = { position: 'absolute' as const, top: 0, left: 0, width: '100%', height: vi.size, transform: `translateY(${vi.start}px)` }
          const checkbox = <Checkbox label="" aria-label={`Elegir ${r.plate}`} checked={selected.has(r.key)} onChange={() => onToggle(r.key)} className="justify-center" />
          if (isMobile) {
            return (
              <div key={r.key} role="listitem" style={style} className="border-b border-line px-1 py-1">
                <div className="flex items-start gap-1">
                  {checkbox}
                  <button type="button" onClick={() => onDetail(r)} className="min-h-touch min-w-0 flex-1 text-left">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{r.plate}</span>
                      <span className={cn('shrink-0 text-xs', pending > 0 ? 'text-danger' : 'text-muted')}>{pending > 0 ? `${pending} sin atender` : 'Todas atendidas'}</span>
                    </span>
                    <span className="block truncate text-sm">{typeLabel(r.last).text}</span>
                    <span className="block truncate text-xs text-muted">
                      {startTime(r.last)} · {r.company || 'Sin empresa'} · {r.armSumHandled}/{r.armSum} atendidas
                    </span>
                  </button>
                  <div className="flex shrink-0">
                    <IconButton label={`Ver ${r.plate} en el mapa`} onClick={() => onLocate(r)} icon={<MapPin className="h-5 w-5" />} />
                    {onHandle && <IconButton label={`Atender alarmas de ${r.plate}`} onClick={() => onHandle(r)} icon={<Pencil className="h-5 w-5" />} />}
                  </div>
                </div>
              </div>
            )
          }
          return (
            <div key={r.key} role="row" style={{ ...style, gridTemplateColumns: grid, width }} className="grid items-center border-b border-line text-sm hover:bg-subtle">
              <div className="flex justify-center">{checkbox}</div>
              <IconButton label={`Ver detalle de ${r.plate}`} onClick={() => onDetail(r)} icon={<Eye className="h-5 w-5" />} />
              {onHandle && <IconButton label={`Atender alarmas de ${r.plate}`} onClick={() => onHandle(r)} icon={pending === 0 ? <CheckCircle2 className="h-5 w-5" /> : <Pencil className="h-5 w-5" />} />}
              {cols.map((c) => (
                <div key={c.id} role="cell" className={cn('truncate px-2', c.id === 'plate' && 'font-semibold')} title={cell(c.id, r)}>
                  {c.id === 'plate' ? (
                    <button type="button" className="min-h-touch underline-offset-2 hover:underline" onClick={() => onLocate(r)} title="Ver en el mapa">
                      {r.plate}
                    </button>
                  ) : (
                    cell(c.id, r)
                  )}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
