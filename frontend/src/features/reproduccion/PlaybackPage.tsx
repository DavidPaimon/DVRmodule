import { lazy, Suspense } from 'react'
import { cn } from '../../shared/lib/cn'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Skeleton } from '../../shared/ui/Skeleton'
import { useAuth } from '../auth/store'
import { useStored } from './lib/useStored'

const VideoView = lazy(() => import('./video/VideoView'))
const TrackView = lazy(() => import('./track/TrackView'))
const SafetyTrackView = lazy(() => import('./track/SafetyTrackView'))

type TabId = 'video' | 'track' | 'safety'
const TABS: Array<{ id: TabId; label: string; privilege: number | null }> = [
  { id: 'video', label: 'Video grabado', privilege: 641 },
  { id: 'track', label: 'Recorrido', privilege: 6 },
  { id: 'safety', label: 'Recorrido de seguridad activa', privilege: null },
]

/** Reproducción (`playback`): video grabado, recorrido histórico y recorrido de seguridad activa. */
export default function PlaybackPage() {
  const me = useAuth((s) => s.me)
  const privs = me?.privileges ?? []
  const allowed = TABS.filter((t) => {
    if (t.id === 'safety') return me?.flags?.enableSafetyTrackPlayback !== false && me?.flags?.isPolice !== true
    return privs.length === 0 || t.privilege === null || privs.includes(t.privilege)
  })
  const [saved, save] = useStored<TabId>('playback.tab', 'video', (v): v is TabId => v === 'video' || v === 'track' || v === 'safety')
  if (allowed.length === 0) return <EmptyState title="Sin acceso a la reproducción" description="Tu cuenta no tiene permiso para reproducir video ni recorridos." />
  const active = allowed.find((t) => t.id === saved) ?? allowed[0]!
  return (
    <div>
      <PageHeader title="Reproducción" description="Revisa lo que ya pasó: video grabado y recorridos de tus vehículos." />
      <div role="tablist" aria-label="Tipo de reproducción" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {allowed.map((t) => (
          <button key={t.id} role="tab" aria-selected={active.id === t.id} onClick={() => save(t.id)} className={cn('min-h-touch shrink-0 border-b-2 px-4 text-sm font-medium', active.id === t.id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}>
            {t.label}
          </button>
        ))}
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <div role="tabpanel" aria-label={active.label}>
          {active.id === 'video' && <VideoView />}
          {active.id === 'track' && <TrackView mode="normal" />}
          {active.id === 'safety' && <SafetyTrackView />}
        </div>
      </Suspense>
    </div>
  )
}
