import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Dialog } from '../../../shared/ui/Dialog'
import { Input } from '../../../shared/ui/Input'
import { toast } from '../../../shared/ui/toastStore'
import { MAP_ALARMS, validateSettings, type LineStyle, type TrackSettings } from './trackSettings'

const hasBit = (n: number, b: number) => ((n >> b) & 1) === 1
const setBit = (n: number, b: number, on: boolean) => (on ? n | (1 << b) : n & ~(1 << b))

const FILTERS: Array<[number, string]> = [[0, 'Ocultar puntos con velocidad 0'], [1, 'Ocultar puntos con latitud y longitud 0'], [2, 'Ocultar puntos sin posición'], [3, 'Buscar también las fotos del servidor']]
const SHOWS: Array<[number, string]> = [[0, 'Marcar las paradas en el mapa'], [1, 'Marcar la dirección de marcha'], [2, 'Marcar las alarmas'], [3, 'Marcar las fotos capturadas'], [4, 'Mostrar velocidad y dirección']]

function LineRow({ label, value, onChange, optionalWeight }: { label: string; value: LineStyle & { custom?: boolean }; onChange: (v: LineStyle & { custom?: boolean }) => void; optionalWeight?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_auto_6rem] items-end gap-3">
      <span className="text-sm font-medium">{label}</span>
      <label className="flex min-h-touch items-center gap-2 text-sm">
        Color
        <input type="color" aria-label={`Color de ${label}`} className="h-10 w-12" value={`#${value.color}`} onChange={(e) => onChange({ ...value, color: e.target.value.replace('#', '') })} />
      </label>
      <div className="flex flex-col gap-1">
        {optionalWeight && <Checkbox label="Grosor propio" checked={!!value.custom} onChange={(e) => onChange({ ...value, custom: e.target.checked })} />}
        <Input label="Grosor" type="number" min={1} max={10} value={String(value.weight)} disabled={optionalWeight && !value.custom} onChange={(e) => onChange({ ...value, weight: Number(e.target.value) || 1 })} />
      </div>
    </div>
  )
}

/** «Más ajustes» del recorrido (settingPlus): filtros, marcas del mapa, alarmas a mostrar y estilo de la línea. */
export function SettingsDialog({ open, value, onClose, onSave }: { open: boolean; value: TrackSettings; onClose: () => void; onSave: (s: TrackSettings) => Promise<{ remote: boolean }> }) {
  const [draft, setDraft] = useState(value)
  const [prev, setPrev] = useState(open)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (open !== prev) {
    setPrev(open)
    if (open) { setDraft(value); setErr(null) }
  }
  const set = (p: Partial<TrackSettings>) => setDraft((d) => ({ ...d, ...p }))
  const save = async () => {
    const e = validateSettings(draft)
    setErr(e)
    if (e || busy) return
    setBusy(true)
    try {
      const r = await onSave(draft)
      toast.success(r.remote ? 'Ajustes del recorrido guardados.' : 'Ajustes guardados en este navegador (el servidor no los aceptó).')
      onClose()
    } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onClose={onClose} title="Más ajustes del recorrido" footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Button><Button onClick={() => void save()} loading={busy}>Guardar ajustes</Button></>}>
      <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col"><legend className="mb-1 text-sm font-semibold">Qué puntos consultar</legend>
          {FILTERS.map(([b, l]) => <Checkbox key={b} label={l} checked={hasBit(draft.filterParam, b)} onChange={(e) => set({ filterParam: setBit(draft.filterParam, b, e.target.checked) })} />)}
        </fieldset>
        <fieldset className="flex flex-col"><legend className="mb-1 text-sm font-semibold">Qué marcar en el mapa</legend>
          {SHOWS.map(([b, l]) => <Checkbox key={b} label={l} checked={hasBit(draft.showType, b)} onChange={(e) => set({ showType: setBit(draft.showType, b, e.target.checked) })} />)}
          <Checkbox label="Mostrar el resumen al terminar" checked={draft.showSummary} onChange={(e) => set({ showSummary: e.target.checked })} />
          <Input label="Parada mínima para marcarla (segundos)" inputMode="numeric" value={String(draft.parkTime)} onChange={(e) => set({ parkTime: Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || 0 })} />
        </fieldset>
        {hasBit(draft.showType, 2) && (
          <fieldset className="flex flex-col"><legend className="mb-1 text-sm font-semibold">Alarmas a marcar</legend>
            {MAP_ALARMS.map((a) => <Checkbox key={a.id} label={a.label} checked={draft.alarmTypes.includes(a.id)} onChange={(e) => set({ alarmTypes: e.target.checked ? [...draft.alarmTypes, a.id] : draft.alarmTypes.filter((x) => x !== a.id) })} />)}
          </fieldset>
        )}
        <fieldset className="flex flex-col gap-3"><legend className="mb-1 text-sm font-semibold">Estilo de la línea</legend>
          <LineRow label="Recorrido con GPS" value={draft.lines.normal} onChange={(v) => set({ lines: { ...draft.lines, normal: v } })} />
          <LineRow label="Datos reenviados" optionalWeight value={draft.lines.resend} onChange={(v) => set({ lines: { ...draft.lines, resend: { ...v, custom: !!v.custom } } })} />
          <LineRow label="Vehículo vacío" optionalWeight value={draft.lines.empty} onChange={(v) => set({ lines: { ...draft.lines, empty: { ...v, custom: !!v.custom } } })} />
          <LineRow label="Vehículo con carga" optionalWeight value={draft.lines.heavy} onChange={(v) => set({ lines: { ...draft.lines, heavy: { ...v, custom: !!v.custom } } })} />
        </fieldset>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      </div>
    </Dialog>
  )
}
