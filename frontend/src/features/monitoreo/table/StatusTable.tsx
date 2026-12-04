import { useMemo, useState } from 'react'
import { Columns3, Download } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { DataTable, type Column } from '../../../shared/ui/DataTable'
import { Dialog } from '../../../shared/ui/Dialog'
import { toast } from '../../../shared/ui/toastStore'
import { StateGlyph } from '../fleet/StateGlyph'
import type { MonitorVehicle } from '../types'
import { STATUS_COLUMNS, loadVisibleColumns, saveVisibleColumns, toCsv } from './columns'

export interface StatusTableProps {
  vehicles: MonitorVehicle[]
  loading?: boolean
  error?: string
  onRetry?: () => void
  selectedId?: number | null
  /** Al pulsar la placa de una fila. */
  onSelect?: (vehicle: MonitorVehicle) => void
  pageSize?: number
  /** Nombre del archivo exportado (sin extensión). */
  exportName?: string
}

/** Tabla de estados de la flota (columnas de `monitorStatus`) con orden, paginación, columnas a elección y CSV. */
export function StatusTable({ vehicles, loading, error, onRetry, selectedId = null, onSelect, pageSize = 25, exportName = 'estados-flota' }: StatusTableProps) {
  const [visible, setVisible] = useState<string[]>(loadVisibleColumns)
  const [picker, setPicker] = useState(false)
  const [draft, setDraft] = useState<string[]>([])

  const defs = useMemo(() => STATUS_COLUMNS.filter((c) => visible.includes(c.id)), [visible])
  const columns = useMemo<Column<MonitorVehicle>[]>(
    () =>
      defs.map((c) => ({
        key: c.id,
        header: c.header,
        sortValue: c.sort,
        primary: c.id === 'idno',
        render: (v) => {
          if (c.id === 'idno') {
            return (
              <button type="button" onClick={() => onSelect?.(v)} aria-current={v.id === selectedId || undefined} className={`inline-flex min-h-touch items-center gap-2 text-left hover:text-accent ${v.id === selectedId ? 'font-semibold text-accent' : ''}`}>
                <StateGlyph state={v.live.state} size={16} />
                {c.text(v)}
              </button>
            )
          }
          const t = c.text(v)
          return c.id === 'alarm' && t ? <span className="text-danger">{t}</span> : t
        },
      })),
    [defs, onSelect, selectedId],
  )

  const openPicker = () => {
    setDraft(visible)
    setPicker(true)
  }
  const apply = () => {
    if (draft.length === 0) return
    const ordered = STATUS_COLUMNS.filter((c) => draft.includes(c.id)).map((c) => c.id)
    setVisible(ordered)
    saveVisibleColumns(ordered)
    setPicker(false)
  }
  const exportCsv = () => {
    if (vehicles.length === 0) {
      toast.error('No hay datos para exportar.')
      return
    }
    const url = URL.createObjectURL(new Blob([toCsv(vehicles, defs)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${exportName}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Se exportaron ${vehicles.length} vehículos.`)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={openPicker}>
          <Columns3 aria-hidden className="h-4 w-4" />
          Columnas
        </Button>
        <Button variant="secondary" onClick={exportCsv} disabled={vehicles.length === 0}>
          <Download aria-hidden className="h-4 w-4" />
          Exportar CSV
        </Button>
      </div>
      <DataTable
        columns={columns} rows={vehicles} rowKey={(v) => String(v.id)} caption="Estado de los vehículos" pageSize={pageSize}
        loading={loading} error={error} onRetry={onRetry} emptyTitle="Sin vehículos" emptyDescription="Ningún vehículo coincide con los filtros."
      />
      <Dialog
        open={picker}
        onClose={() => setPicker(false)}
        title="Columnas de la tabla"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPicker(false)}>Cancelar</Button>
            <Button onClick={apply} disabled={draft.length === 0}>Guardar</Button>
          </>
        }
      >
        <div className="flex flex-col">
          {STATUS_COLUMNS.map((c) => (
            <Checkbox key={c.id} label={c.header} checked={draft.includes(c.id)} onChange={(e) => setDraft((d) => (e.target.checked ? [...d, c.id] : d.filter((x) => x !== c.id)))} />
          ))}
          {draft.length === 0 && <p role="alert" className="mt-2 text-sm text-danger">Elige al menos una columna.</p>}
        </div>
      </Dialog>
    </div>
  )
}
