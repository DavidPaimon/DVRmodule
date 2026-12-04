import { useMemo, useState } from 'react'
import { CheckCircle2, Circle, ImageIcon, MapPin, Pencil } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { cn } from '../../../../shared/lib/cn'
import { useLocationContext } from '../../location/slots'
import { useAlarmConfig } from '../config'
import { alarmEngine } from '../engine'
import { duration, endTime, infoText, limitAndSpeed, position, startTime, statusLabel, typeLabel } from '../present'
import { useAlarmRev } from '../useAlarmRev'
import type { AlarmEvent } from '../types'
import { EvidenceView } from './EvidenceView'
import { HandleDialog } from './HandleDialog'
import { Sheet } from './Sheet'

/** Detalle de una fila: todas las alarmas del vehículo en la categoría, adjuntos y atención. */
export function AlarmDetailSheet({ rowKey, onClose }: { rowKey: string | null; onClose: () => void }) {
  const rev = useAlarmRev()
  const cfg = useAlarmConfig()
  const { select } = useLocationContext()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [openEvidence, setOpenEvidence] = useState<string | null>(null)
  const [handling, setHandling] = useState<AlarmEvent[] | null>(null)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const events = useMemo(() => (rowKey ? alarmEngine.eventsOfRow(rowKey) : []), [rowKey, rev])
  const row = rowKey ? alarmEngine.getRows().find((r) => r.key === rowKey) : undefined
  const title = row ? `Alarmas de ${row.plate}` : 'Detalle de alarmas'
  const toggle = (g: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(g)) n.delete(g)
      else n.add(g)
      return n
    })
  const chosen = events.filter((e) => picked.has(e.guid))
  const close = () => {
    setPicked(new Set())
    setOpenEvidence(null)
    onClose()
  }

  return (
    <>
      <Sheet
        open={rowKey !== null}
        onClose={close}
        title={title}
        footer={
          cfg.perms.canHandle && events.length > 0 ? (
            <Button disabled={chosen.length === 0} onClick={() => setHandling(chosen)}>
              Atender seleccionadas ({chosen.length})
            </Button>
          ) : undefined
        }
      >
        {row && (
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>{row.company || 'Sin empresa'}</span>
            {row.driver && <span>Conductor: {row.driver}</span>}
            <span>
              {row.armSumHandled} de {row.armSum} atendidas
            </span>
            {row.vehicleId !== null && (
              <Button variant="ghost" className="min-h-touch" onClick={() => { select(row.vehicleId); close() }}>
                <MapPin className="h-4 w-4" aria-hidden /> Ver en el mapa
              </Button>
            )}
          </div>
        )}
        {events.length === 0 ? (
          <EmptyState title="Sin alarmas" description="Las alarmas de este vehículo ya se quitaron de la lista." />
        ) : (
          <ul className="flex flex-col">
            {events.map((e) => {
              const t = typeLabel(e)
              const info = infoText(e)
              const speed = limitAndSpeed(e)
              const showEvidence = openEvidence === e.guid
              return (
                <li key={e.guid} className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0">
                  <div className="flex items-start gap-2">
                    {cfg.perms.canHandle && <Checkbox label="" aria-label={`Elegir alarma ${t.text}`} checked={picked.has(e.guid)} onChange={() => toggle(e.guid)} className="shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">
                        {t.text}
                        {t.en && <span className="ml-1 text-sm font-normal text-muted">(sin traducción)</span>}
                      </p>
                      <p className={cn('flex items-center gap-1 text-sm', e.handled ? 'text-muted' : 'text-danger')}>
                        {e.handled ? <CheckCircle2 aria-hidden className="h-4 w-4" /> : <Circle aria-hidden className="h-4 w-4" />}
                        {statusLabel(e)}
                      </p>
                      <dl className="mt-1 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-0.5 text-sm">
                        <dt className="text-muted">Inicio</dt>
                        <dd>{startTime(e)}</dd>
                        <dt className="text-muted">Fin</dt>
                        <dd>{e.end ? endTime(e) : 'En curso o sin fin'}</dd>
                        {e.end && (
                          <>
                            <dt className="text-muted">Duración</dt>
                            <dd>{duration(e)}</dd>
                          </>
                        )}
                        {info && (
                          <>
                            <dt className="text-muted">Información</dt>
                            <dd className="break-words">{info}</dd>
                          </>
                        )}
                        {speed && (
                          <>
                            <dt className="text-muted">Límite / velocidad</dt>
                            <dd>{speed} km/h</dd>
                          </>
                        )}
                        <dt className="text-muted">Posición</dt>
                        <dd className="break-words">{position(e, 'start') || '—'}</dd>
                        {e.handled && e.handleContent && (
                          <>
                            <dt className="text-muted">Atención</dt>
                            <dd className="break-words">{e.handleContent}</dd>
                          </>
                        )}
                        {(e.start?.mediaNum ?? 0) > 0 && (
                          <>
                            <dt className="text-muted">Adjuntos</dt>
                            <dd>{e.start?.mediaNum}</dd>
                          </>
                        )}
                      </dl>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" aria-expanded={showEvidence} onClick={() => setOpenEvidence(showEvidence ? null : e.guid)}>
                      <ImageIcon className="h-4 w-4" aria-hidden /> {showEvidence ? 'Ocultar adjuntos' : 'Ver adjuntos'}
                    </Button>
                    {cfg.perms.canHandle && (
                      <Button variant="secondary" onClick={() => setHandling([e])}>
                        <Pencil className="h-4 w-4" aria-hidden /> {e.handled ? 'Volver a atender' : 'Atender'}
                      </Button>
                    )}
                  </div>
                  {showEvidence && <EvidenceView event={e} />}
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>
      {handling && <HandleDialog events={handling} onClose={() => setHandling(null)} onDone={() => setPicked(new Set())} />}
    </>
  )
}
