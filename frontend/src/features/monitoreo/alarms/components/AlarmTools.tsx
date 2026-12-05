import { useMemo, useRef, useState } from 'react'
import { BellRing, History, ShieldOff } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { useAlarmConfig } from '../config'
import { alarmEngine } from '../engine'
import { useAlarmRev } from '../useAlarmRev'
import { toTalkRequests, type TalkRequest } from '../talk'
import { AlarmHistoryDialog } from './AlarmHistoryDialog'
import { ShieldDialog } from './ShieldDialog'
import { TalkRequestsDialog } from './TalkRequestsDialog'

/** Herramientas del panel de alarmas: histórico, bloqueo por tipo y solicitudes de conversación. */
export function AlarmTools({ onTalk }: { onTalk?: (devIdno: string) => void }) {
  const cfg = useAlarmConfig()
  const rev = useAlarmRev()
  const [open, setOpen] = useState<null | 'history' | 'shield' | 'talk'>(null)
  const [shield, setShield] = useState<ReadonlySet<number> | null>(null)
  const [rejected, setRejected] = useState<ReadonlySet<string>>(new Set())
  const firstSeen = useRef(new Map<string, number>())
  const requests = useMemo<TalkRequest[]>(
    () =>
      toTalkRequests(alarmEngine.notices)
        .filter((r) => !rejected.has(r.devIdno))
        .map((r) => {
          if (!firstSeen.current.has(r.devIdno)) firstSeen.current.set(r.devIdno, Date.now())
          return { ...r, since: firstSeen.current.get(r.devIdno)! }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rev, rejected],
  )

  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <Button variant="secondary" onClick={() => setOpen('history')}><History className="h-4 w-4" aria-hidden /> Histórico</Button>
      {cfg.perms.mask && <Button variant="secondary" onClick={() => setOpen('shield')}><ShieldOff className="h-4 w-4" aria-hidden /> Bloquear tipos</Button>}
      {cfg.perms.talkback && (
        <Button variant="secondary" onClick={() => setOpen('talk')}><BellRing className="h-4 w-4" aria-hidden /> Solicitudes de conversación{requests.length ? ` (${requests.length})` : ''}</Button>
      )}
      {open === 'history' && <AlarmHistoryDialog onClose={() => setOpen(null)} />}
      {open === 'shield' && <ShieldDialog initial={shield ?? cfg.shield} onClose={() => setOpen(null)} onSaved={setShield} />}
      {open === 'talk' && (
        <TalkRequestsDialog
          requests={requests}
          blocked={false}
          onClose={() => setOpen(null)}
          onTalk={(d) => onTalk?.(d)}
          onReject={(ids) => setRejected((c) => new Set([...c, ...ids]))}
        />
      )}
    </div>
  )
}
