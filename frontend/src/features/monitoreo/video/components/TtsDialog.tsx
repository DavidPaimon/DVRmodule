import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { IconButton } from '../../../../shared/ui/IconButton'
import { toast } from '../../../../shared/ui/toastStore'
import { useMonitorVehicles } from '../../data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../fleet/VehicleTreeSelect'
import { sendTts, ttsText } from '../api/device'
import { addFixedPhrase, deleteFixedPhrase, fetchFixedPhrases, TTS_MAX } from '../api/tts'
import { errorMessage, resultMessage, type DeviceResult } from '../api/commandResult'
import type { MonitorVehicle } from '../../types'
import { TTS_TYPES } from '../constants'
import { ConfirmCommand } from './ConfirmCommand'
import { ttsDevice, vehicleName } from './devices'

const PHRASES_KEY = ['video', 'tts', 'phrases'] as const

/**
 * Envía un mensaje de texto/voz a uno o varios vehículos (`issuedInformation.js`): se envía de a uno, solo a los que
 * están en línea; guarda frases fijas; máximo 1023 caracteres.
 */
export function TtsDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const [ids, setIds] = useState<number[]>([vehicle.id])
  const [text, setText] = useState('')
  const [bits, setBits] = useState<number[]>([8])
  const [save, setSave] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState('')
  const phrases = useQuery({ queryKey: PHRASES_KEY, queryFn: ({ signal }) => fetchFixedPhrases(signal), enabled: open, retry: false })
  const addPhrase = useMutation({ mutationFn: addFixedPhrase, onSuccess: () => qc.invalidateQueries({ queryKey: PHRASES_KEY }) })
  const delPhrase = useMutation({
    mutationFn: deleteFixedPhrase,
    onSuccess: () => {
      toast.success('Frase eliminada.')
      void qc.invalidateQueries({ queryKey: PHRASES_KEY })
    },
    onError: () => toast.error('No se pudo eliminar la frase.'),
  })

  const selected = useMemo(() => {
    const byId = new Map(vehicles.map((v) => [v.id, v]))
    if (!byId.has(vehicle.id)) byId.set(vehicle.id, vehicle)
    return ids.map((i) => byId.get(i)).filter((v): v is MonitorVehicle => !!v)
  }, [ids, vehicles, vehicle])
  /** Texto tal como lo ve el usuario (sin saltos de línea); `ttsText` escapa las comillas al enviar y su largo es el que cuenta el CMS. */
  const clean = text.replace(/[\r\n]/g, '').trim()
  const wireLength = ttsText(clean).length
  const flag = bits.reduce((a, b) => a | b, 0)
  const types = TTS_TYPES.filter((t) => bits.includes(t.bit)).map((t) => t.label)
  const online = selected.filter((v) => ttsDevice(v))

  const submit = () => {
    if (selected.length === 0) return setErr('Elige al menos un vehículo.')
    if (!clean) return setErr('Escribe el mensaje.')
    if (wireLength > TTS_MAX) return setErr(`El mensaje no puede pasar de ${TTS_MAX} caracteres.`)
    setErr('')
    setConfirm(true)
  }

  const run = async (): Promise<DeviceResult[]> => {
    const out: DeviceResult[] = []
    for (const v of selected) {
      const dev = ttsDevice(v)
      const key = dev ?? v.devIdnos[0] ?? vehicleName(v)
      if (!dev) {
        out.push({ devIdno: key, ok: false, message: `${vehicleName(v)}: fuera de línea, no se envió.` })
        continue
      }
      try {
        const r = await sendTts(dev, clean, flag, vehicleName(v))
        out.push({ devIdno: key, ok: r?.result === 0, message: `${vehicleName(v)}: ${resultMessage(r?.result)}` })
      } catch (e) {
        out.push({ devIdno: key, ok: false, message: `${vehicleName(v)}: ${errorMessage(e)}` })
      }
    }
    if (save && out.some((r) => r.ok)) addPhrase.mutate(clean)
    return out
  }

  return (
    <>
      <Dialog
        open={open && !confirm}
        onClose={onClose}
        title={`Enviar mensaje · ${vehicleName(vehicle)}`}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button onClick={submit}>Enviar mensaje</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <VehicleTreeSelect label="Vehículos" value={ids} onChange={setIds} title="Vehículos que recibirán el mensaje" minSelected={1} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tts-text" className="text-sm font-medium">Mensaje</label>
            <textarea id="tts-text" rows={4} value={text} maxLength={TTS_MAX + 100} onChange={(e) => setText(e.target.value)} aria-describedby="tts-count" aria-invalid={err ? true : undefined} className="w-full rounded border border-line bg-surface p-3 text-base" />
            <p id="tts-count" className={wireLength > TTS_MAX ? 'text-sm text-danger' : 'text-sm text-muted'}>{wireLength} de {TTS_MAX} caracteres</p>
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-medium">Frases fijas</h3>
            {phrases.isLoading ? (
              <p className="text-sm text-muted">Cargando frases…</p>
            ) : phrases.isError ? (
              <p className="text-sm text-muted">No se pudieron cargar las frases fijas.</p>
            ) : (phrases.data ?? []).length === 0 ? (
              <p className="text-sm text-muted">Aún no hay frases fijas. Marca «Guardar como frase fija» al enviar para crear una.</p>
            ) : (
              <ul className="flex max-h-40 flex-col overflow-y-auto">
                {phrases.data!.map((p) => (
                  <li key={p.id} className="flex items-center gap-1 border-b border-line">
                    <button type="button" className="min-h-touch flex-1 truncate text-left text-sm" title={p.content} onClick={() => setText(p.content)}>
                      {p.content.length > 50 ? `${p.content.slice(0, 50)}…` : p.content}
                    </button>
                    <IconButton label={`Eliminar la frase «${p.content.slice(0, 20)}»`} onClick={() => { if (window.confirm(`¿Eliminar la frase fija «${p.content.slice(0, 60)}»?`)) delPhrase.mutate(p.id) }} icon={<Trash2 className="h-4 w-4" />} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-sm font-medium">Cómo se entrega</legend>
            {TTS_TYPES.map((t) => (
              <Checkbox key={t.bit} label={t.label} checked={bits.includes(t.bit)} onChange={(e) => setBits(e.target.checked ? [...bits, t.bit] : bits.filter((b) => b !== t.bit))} />
            ))}
            {flag === 0 && <p className="text-sm text-muted">Sin ningún tipo marcado, el mensaje se envía como mensaje directo (32768).</p>}
          </fieldset>
          <Checkbox label="Guardar como frase fija al enviar" checked={save} onChange={(e) => setSave(e.target.checked)} />
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </div>
      </Dialog>
      <ConfirmCommand
        open={open && confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar mensaje"
        vehicleName={selected.length === 1 ? vehicleName(selected[0]!) : `${selected.length} vehículos`}
        effect={<>Envía «{clean.length > 80 ? `${clean.slice(0, 80)}…` : clean}»{types.length ? ` como ${types.join(', ').toLowerCase()}` : ''}. Solo se envía a los vehículos en línea ({online.length} de {selected.length}), de a uno.</>}
        devices={selected.map((v) => ttsDevice(v) ?? v.devIdnos[0] ?? vehicleName(v))}
        confirmLabel="Enviar mensaje"
        successMessage={selected.length === 1 ? `Mensaje enviado a ${vehicleName(selected[0]!)}.` : `Mensaje enviado a ${selected.length} vehículos.`}
        run={run}
        onDone={(r) => {
          if (r.every((x) => x.ok)) {
            setText('')
            setConfirm(false)
            onClose()
          }
        }}
      />
    </>
  )
}
