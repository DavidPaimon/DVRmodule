import { Bell, Volume2, VolumeX } from 'lucide-react'
import { alarmEngine } from '../engine'
import { AlarmHost } from '../AlarmHost'
import { useFeedStatus } from '../feedStore'
import { useSoundSettings } from '../sound'
import { useAlarmRev } from '../useAlarmRev'
import { AlarmPopup } from './AlarmPopup'

/** Indicador sobre el mapa: alarmas sin atender y control de silencio. Monta el sondeo y los popups. */
export function AlarmBell() {
  useAlarmRev()
  const muted = useSoundSettings((s) => s.muted)
  const setMuted = useSoundSettings((s) => s.setMuted)
  const error = useFeedStatus((s) => s.error)
  const pending = alarmEngine.pendingCount
  return (
    <>
      <AlarmHost />
      <div role="group" aria-label="Alarmas" className="flex items-center rounded border border-line bg-surface shadow-pop">
        <span className="flex min-h-touch items-center gap-1.5 px-3 text-sm" aria-live="polite">
          <Bell aria-hidden className="h-4 w-4" />
          <span>{pending > 0 ? `${pending} sin atender` : 'Sin alarmas'}</span>
          {error && <span className="text-xs text-danger"> · sin conexión</span>}
        </span>
        <button
          type="button"
          aria-pressed={muted}
          aria-label={muted ? 'Activar sonido de alarmas' : 'Silenciar alarmas'}
          title={muted ? 'Activar sonido de alarmas' : 'Silenciar alarmas'}
          onClick={() => setMuted(!muted)}
          className="flex h-11 w-11 items-center justify-center border-l border-line hover:bg-subtle"
        >
          {muted ? <VolumeX aria-hidden className="h-5 w-5" /> : <Volume2 aria-hidden className="h-5 w-5" />}
        </button>
      </div>
      <AlarmPopup />
    </>
  )
}
