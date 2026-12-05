import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Square } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { useMonitorVehicles } from '../../data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../fleet/VehicleTreeSelect'
import { parseChnMap, resolveChannel } from '../chnParse'
import { LivePlayerCell } from '../player/LivePlayerCell'
import { batchAt, buildQueue, nextBatchIndex, POLL_DEFAULTS, validatePoll, type PollConfig } from '../poll'
import { channelCount, vehicleName, videoDevice } from './devices'

const CHANNELS = Array.from({ length: 16 }, (_, i) => i)

/** Encuesta de video: rota vehículos y canales en una rejilla (como «Encuesta de video» del CMS). */
export function PollDialog({ open, onClose, initialIds = [] }: { open: boolean; onClose: () => void; initialIds?: number[] }) {
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const [ids, setIds] = useState<number[]>(initialIds)
  const [cfg, setCfg] = useState<PollConfig>(POLL_DEFAULTS)
  const [secs, setSecs] = useState(String(POLL_DEFAULTS.seconds))
  const [idle, setIdle] = useState(String(POLL_DEFAULTS.idleMinutes))
  const [size, setSize] = useState('4')
  const [err, setErr] = useState('')
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const [index, setIndex] = useState(0)
  const [left, setLeft] = useState(0)
  const lastActivity = useRef(Date.now())

  const chosen = useMemo(() => {
    const byId = new Map(vehicles.map((v) => [v.id, v]))
    return ids.map((i) => byId.get(i)).filter((v) => !!v && (!cfg.accOnly || v.live.acc === true))
  }, [ids, vehicles, cfg.accOnly])
  const queue = useMemo(
    () =>
      buildQueue(
        chosen.map((v) => {
          const dev = videoDevice(v!)
          return { id: v!.id, devIdno: dev?.id ?? '', title: vehicleName(v!), channels: channelCount(v!) }
        }),
        cfg.channels,
      ),
    [chosen, cfg.channels],
  )
  const winSize = Number(size)
  const batch = useMemo(() => (running ? batchAt(queue, winSize, index, cfg.loop) : []), [running, queue, winSize, index, cfg.loop])

  const stop = () => {
    setRunning(false)
    setPaused(false)
    setIndex(0)
  }

  const start = () => {
    const next: PollConfig = { ...cfg, seconds: Number(secs), idleMinutes: Number(idle) }
    const msg = validatePoll(next, ids.length)
    if (msg) return setErr(msg)
    if (cfg.accOnly && chosen.length === 0) return setErr('Ningún vehículo elegido tiene el ACC encendido.')
    if (queue.length === 0) return setErr('Los canales elegidos no existen en los vehículos seleccionados.')
    setCfg(next)
    setErr('')
    lastActivity.current = Date.now()
    setIndex(0)
    setLeft(next.seconds)
    setPaused(false)
    setRunning(true)
  }

  // reloj de la encuesta: cuenta atrás de la tanda e inactividad del usuario
  useEffect(() => {
    if (!running) return
    const t = window.setInterval(() => {
      if (Date.now() - lastActivity.current > cfg.idleMinutes * 60_000) return stop()
      if (paused) return
      setLeft((l) => {
        if (l > 1) return l - 1
        const nx = nextBatchIndex(queue.length, winSize, index, cfg.loop)
        if (nx === null) {
          stop()
          return 0
        }
        setIndex(nx)
        return cfg.seconds
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [running, paused, queue.length, winSize, index, cfg.loop, cfg.seconds, cfg.idleMinutes])

  useEffect(() => {
    if (!running) return
    const mark = () => { lastActivity.current = Date.now() }
    window.addEventListener('pointermove', mark)
    window.addEventListener('keydown', mark)
    return () => {
      window.removeEventListener('pointermove', mark)
      window.removeEventListener('keydown', mark)
    }
  }, [running])

  const close = () => {
    stop()
    onClose()
  }
  const byDev = useMemo(() => new Map(vehicles.map((v) => [videoDevice(v)?.id ?? '', v])), [vehicles])
  const cols = winSize >= 9 ? 'grid-cols-2 min-[640px]:grid-cols-3' : 'grid-cols-1 min-[480px]:grid-cols-2'

  return (
    <Dialog open={open} onClose={close} title="Encuesta de video" footer={<Button variant="secondary" onClick={close}>Cerrar</Button>}>
      <div className="flex flex-col gap-4">
        {!running ? (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); start() }}>
            <VehicleTreeSelect label="Vehículos" value={ids} onChange={setIds} title="Vehículos de la encuesta" minSelected={1} />
            <fieldset className="flex flex-col">
              <legend className="mb-1 text-sm font-medium">Canales</legend>
              <div className="flex flex-wrap gap-x-4">
                {CHANNELS.map((c) => (
                  <Checkbox key={c} label={`CH${c + 1}`} checked={cfg.channels.includes(c)} onChange={(e) => setCfg({ ...cfg, channels: e.target.checked ? [...cfg.channels, c].sort((a, b) => a - b) : cfg.channels.filter((x) => x !== c) })} />
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Segundos por tanda" inputMode="numeric" value={secs} onChange={(e) => setSecs(e.target.value)} hint="Mínimo 10." />
              <Input label="Parar tras (min) sin actividad" inputMode="numeric" value={idle} onChange={(e) => setIdle(e.target.value)} />
              <Select label="Ventanas a la vez" value={size} onChange={(e) => setSize(e.target.value)} options={[{ value: '1', label: '1' }, { value: '4', label: '4' }, { value: '9', label: '9' }]} />
            </div>
            <Checkbox label="Repetir al terminar la lista" checked={cfg.loop} onChange={(e) => setCfg({ ...cfg, loop: e.target.checked })} />
            <Checkbox label="Solo vehículos con el ACC encendido" checked={cfg.accOnly} onChange={(e) => setCfg({ ...cfg, accOnly: e.target.checked })} />
            {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            <div><Button type="submit"><Play aria-hidden className="h-4 w-4" /> Iniciar encuesta</Button></div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden className="h-4 w-4" /> : <Pause aria-hidden className="h-4 w-4" />} {paused ? 'Continuar encuesta' : 'Pausar encuesta'}</Button>
              <Button variant="secondary" onClick={stop}><Square aria-hidden className="h-4 w-4" /> Detener encuesta</Button>
              <span role="status" className="text-sm text-muted">{paused ? 'En pausa.' : `Siguiente tanda en ${left} s.`} Se detiene sola tras {cfg.idleMinutes} min sin actividad.</span>
            </div>
            <div className={`grid gap-2 ${cols}`}>
              {batch.map((t) => {
                const v = byDev.get(t.devIdno)
                const target = resolveChannel(parseChnMap((v as { remark?: string } | undefined)?.remark), t.devIdno, t.channel)
                return <LivePlayerCell key={`${t.devIdno}-${t.channel}-${index}`} devIdno={target.devIdno} channel={target.chn} title={t.title} stream={1} online={v?.live.online ?? true} active onActiveChange={() => undefined} autoCloseMin={0} />
              })}
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
