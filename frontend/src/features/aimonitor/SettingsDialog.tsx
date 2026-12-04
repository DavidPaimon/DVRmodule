import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '../../shared/ui/Button'
import { Dialog } from '../../shared/ui/Dialog'
import { Select } from '../../shared/ui/Select'
import { Tabs } from '../../shared/ui/Tabs'
import { toast } from '../../shared/ui/toastStore'
import { alarmName } from './alarmCatalog'
import { saveAlarmShield, saveAlarmSoundEnable, saveAlarmWinEnable } from './api'
import type { RiskCardId } from './engine'
import { ALL_CARDS, CARD_INFO, type CardPrefs } from './prefs'
import { SAFETY_INFO_KEY } from './useSafetyMonitor'
import type { SafetyConfig } from './types'

export type SettingsTab = 'shield' | 'win' | 'sound' | 'risk'

const same = (a: number[], b: number[]) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i])

function TypeChecklist({ ids, selected, onChange, legend }: { ids: number[]; selected: number[]; onChange: (v: number[]) => void; legend: string }) {
  const [extra, setExtra] = useState('')
  const [q, setQ] = useState('')
  const all = useMemo(() => [...new Set([...ids, ...selected])].sort((a, b) => a - b), [ids, selected])
  const shown = all.filter((id) => !q || `${id} ${alarmName(id)}`.toLowerCase().includes(q.toLowerCase()))
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const add = () => {
    const n = Number(extra)
    if (!Number.isInteger(n) || n <= 0) return toast.error('Escribe un número de tipo de alarma válido.')
    if (!selected.includes(n)) onChange([...selected, n])
    setExtra('')
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Buscar tipo de alarma" placeholder="Buscar" className="min-h-touch flex-1 rounded border border-line bg-surface px-3 text-base" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="secondary" onClick={() => onChange(all)}>Marcar todos</Button>
        <Button variant="secondary" onClick={() => onChange([])}>Quitar todos</Button>
      </div>
      {all.length === 0 && <p className="text-sm text-muted">Los tipos de alarma aparecen aquí a medida que llegan. También puedes agregar uno por su número.</p>}
      <ul className="grid max-h-56 gap-x-4 overflow-y-auto sm:grid-cols-2">
        {shown.map((id) => (
          <li key={id}>
            <label className="flex min-h-touch items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={selected.includes(id)} onChange={() => toggle(id)} />
              {alarmName(id)} <span className="text-muted">({id})</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <input aria-label="Número de tipo de alarma a agregar" inputMode="numeric" placeholder="Número de tipo" className="min-h-touch w-40 rounded border border-line bg-surface px-3 text-base" value={extra} onChange={(e) => setExtra(e.target.value.replace(/\D/g, ''))} />
        <Button variant="secondary" onClick={add}>Agregar tipo</Button>
      </div>
    </fieldset>
  )
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-touch items-center gap-2 text-sm font-medium">
      <input type="checkbox" role="switch" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label} <span className="font-normal text-muted">({checked ? 'activado' : 'desactivado'})</span>
    </label>
  )
}

interface Props {
  open: boolean
  onClose: () => void
  config: SafetyConfig
  knownTypes: number[]
  prefs: CardPrefs
  onPrefs: (p: CardPrefs) => void
  initialTab?: SettingsTab
}

/** Ajustes en 4 pestañas: escudo, ventana emergente, sonido y tarjetas de riesgo. Un «Guardar» por pestaña. */
export function SettingsDialog({ open, onClose, config, knownTypes, prefs, onPrefs, initialTab = 'shield' }: Props) {
  const qc = useQueryClient()
  const [shield, setShield] = useState(config.shield)
  const [winTypes, setWinTypes] = useState(config.winTypes)
  const [winEnabled, setWinEnabled] = useState(config.winEnabled)
  const [occasion, setOccasion] = useState<0 | 1>(config.winOccasion)
  const [soundTypes, setSoundTypes] = useState(config.soundTypes)
  const [soundEnabled, setSoundEnabled] = useState(config.soundEnabled)
  const [cards, setCards] = useState(prefs)
  const [busy, setBusy] = useState<SettingsTab | null>(null)
  const inFlight = useRef(false)

  useEffect(() => {
    if (!open) return
    setShield(config.shield); setWinTypes(config.winTypes); setWinEnabled(config.winEnabled); setOccasion(config.winOccasion)
    setSoundTypes(config.soundTypes); setSoundEnabled(config.soundEnabled); setCards(prefs)
    // Solo al abrir: no pisar lo que el usuario está editando cuando llega un refresco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const run = async (tab: SettingsTab, fn: () => Promise<void>, ok: string) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(tab)
    try {
      await fn()
      await qc.invalidateQueries({ queryKey: SAFETY_INFO_KEY })
      toast.success(ok)
    } catch (e) {
      toast.error(`No se pudo guardar: ${e instanceof Error ? e.message : 'error desconocido'}`)
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const dirty = {
    shield: !same(shield, config.shield),
    win: !same(winTypes, config.winTypes) || winEnabled !== config.winEnabled || occasion !== config.winOccasion,
    sound: !same(soundTypes, config.soundTypes) || soundEnabled !== config.soundEnabled,
  }
  const saveBtn = (tab: SettingsTab, label: string, onClick: () => void) => (
    <div className="mt-4 flex items-center justify-end gap-3">
      {tab !== 'risk' && dirty[tab] && <span className="text-sm text-warning" role="status">Cambios sin guardar</span>}
      <Button loading={busy === tab} disabled={tab !== 'risk' && !dirty[tab]} onClick={onClick}>{label}</Button>
    </div>
  )

  const move = (id: RiskCardId, d: -1 | 1) => {
    const order = [...cards.order]
    const i = order.indexOf(id)
    const j = i + d
    if (j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j]!, order[i]!]
    setCards({ ...cards, order })
  }

  const ids = knownTypes
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} title="Ajustes del monitor" footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}>
      <Tabs
        label="Ajustes del monitor"
        defaultId={initialTab}
        tabs={[
          {
            id: 'shield', label: 'Alarmas ocultas',
            panel: (
              <div className="pt-3">
                <p className="mb-2 text-sm text-muted">Las alarmas de los tipos marcados no se muestran en este monitor.</p>
                <TypeChecklist ids={ids} selected={shield} onChange={setShield} legend="Tipos de alarma que quieres ocultar" />
                {saveBtn('shield', 'Guardar alarmas ocultas', () => void run('shield', () => saveAlarmShield(shield), `Se ocultarán ${shield.length} tipos de alarma.`))}
              </div>
            ),
          },
          {
            id: 'win', label: 'Ventana emergente',
            panel: (
              <div className="flex flex-col gap-3 pt-3">
                <Switch label="Avisar con una ventana emergente" checked={winEnabled} onChange={setWinEnabled} />
                <Select label="Cuándo avisar" value={String(occasion)} onChange={(e) => setOccasion(e.target.value === '0' ? 0 : 1)} options={[{ value: '1', label: 'Al recibir la alarma' }, { value: '0', label: 'Al recibir el adjunto' }]} />
                <TypeChecklist ids={ids} selected={winTypes} onChange={setWinTypes} legend="Tipos que activan el aviso" />
                {saveBtn('win', 'Guardar aviso emergente', () => void run('win', () => saveAlarmWinEnable(winTypes, winEnabled, occasion), winEnabled ? 'El aviso emergente quedó activado.' : 'El aviso emergente quedó desactivado.'))}
              </div>
            ),
          },
          {
            id: 'sound', label: 'Sonido',
            panel: (
              <div className="flex flex-col gap-3 pt-3">
                <Switch label="Sonar al llegar una alarma" checked={soundEnabled} onChange={setSoundEnabled} />
                <p className="text-sm text-muted">Suena solo si el vehículo tiene riesgo; más pitidos cuanto mayor es el nivel.</p>
                <TypeChecklist ids={ids} selected={soundTypes} onChange={setSoundTypes} legend="Tipos que hacen sonar la alarma" />
                {saveBtn('sound', 'Guardar sonido', () => void run('sound', () => saveAlarmSoundEnable(soundTypes, soundEnabled), soundEnabled ? 'El sonido quedó activado.' : 'El sonido quedó desactivado.'))}
              </div>
            ),
          },
          {
            id: 'risk', label: 'Tarjetas de riesgo',
            panel: (
              <div className="pt-3">
                <p className="mb-2 text-sm text-muted">Elige qué tarjetas ves y en qué orden. Se guarda en este navegador.</p>
                <ul>
                  {cards.order.filter((id) => ALL_CARDS.includes(id)).map((id, i, arr) => (
                    <li key={id} className="flex items-center gap-2 border-b border-line">
                      <label className="flex min-h-touch flex-1 items-center gap-2 text-sm">
                        <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={!cards.hidden.includes(id)} onChange={(e) => setCards({ ...cards, hidden: e.target.checked ? cards.hidden.filter((x) => x !== id) : [...cards.hidden, id] })} />
                        {CARD_INFO[id].title}
                      </label>
                      <Button variant="ghost" aria-label={`Subir ${CARD_INFO[id].title}`} disabled={i === 0} onClick={() => move(id, -1)}><ArrowUp className="h-4 w-4" aria-hidden /></Button>
                      <Button variant="ghost" aria-label={`Bajar ${CARD_INFO[id].title}`} disabled={i === arr.length - 1} onClick={() => move(id, 1)}><ArrowDown className="h-4 w-4" aria-hidden /></Button>
                    </li>
                  ))}
                </ul>
                {saveBtn('risk', 'Guardar tarjetas', () => { onPrefs(cards); toast.success('Las tarjetas se actualizaron.') })}
              </div>
            ),
          },
        ]}
      />
    </Dialog>
  )
}
