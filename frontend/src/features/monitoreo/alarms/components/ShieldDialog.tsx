import { useMemo, useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { normalize } from '../../../../shared/lib/normalize'
import { toast } from '../../../../shared/ui/toastStore'
import { errorMessage } from '../../data/errors'
import { saveAlarmShield, shieldGroups } from '../shield'

/** Bloqueo de alarmas por tipo (`alarmShield.html`, type=1): las marcadas dejan de avisar y de entrar en las listas. */
export function ShieldDialog({ initial, onClose, onSaved }: { initial: ReadonlySet<number>; onClose: () => void; onSaved: (types: Set<number>) => void }) {
  const groups = useMemo(() => shieldGroups(), [])
  const [checked, setChecked] = useState<Set<number>>(new Set(initial))
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(false)
  const q = normalize(query)
  const visible = groups.map((g) => ({ ...g, types: g.types.filter((t) => !q || normalize(`${t.text} ${g.label}`).includes(q)) })).filter((g) => g.types.length)

  const toggle = (types: number[], on: boolean) => setChecked((c) => { const n = new Set(c); for (const t of types) if (on) n.add(t); else n.delete(t); return n })
  const save = async () => {
    if (pending) return
    setPending(true)
    try {
      const r = await saveAlarmShield(1, [...checked])
      if (r?.result !== undefined && r.result !== 0) throw new Error('rechazado')
      toast.success(checked.size === 0 ? 'Ya no hay tipos de alarma bloqueados.' : `Se bloquearon ${checked.size} tipos de alarma.`)
      onSaved(checked)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error && e.message === 'rechazado' ? 'El servidor rechazó el bloqueo.' : errorMessage(e, 'No se pudo guardar el bloqueo.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Bloquear tipos de alarma"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => void save()} loading={pending}>Guardar bloqueo ({checked.size})</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input label="Buscar tipo" value={query} onChange={(e) => setQuery(e.target.value)} />
        <p className="text-sm text-muted">Los tipos marcados no avisan ni aparecen en Monitoreo. No se borran del servidor.</p>
        {visible.map((g) => {
          const all = g.types.every((t) => checked.has(t.type))
          return (
            <fieldset key={g.cls} className="flex flex-col">
              <legend className="mb-1 text-sm font-semibold">{g.label}</legend>
              <Checkbox label="Marcar todas de este grupo" checked={all} onChange={(e) => toggle(g.types.map((t) => t.type), e.target.checked)} />
              <div className="grid gap-x-4 sm:grid-cols-2">
                {g.types.map((t) => <Checkbox key={t.type} label={t.text} checked={checked.has(t.type)} onChange={(e) => toggle([t.type], e.target.checked)} />)}
              </div>
            </fieldset>
          )
        })}
      </div>
    </Dialog>
  )
}
