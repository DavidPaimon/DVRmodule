import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Construction, Search } from 'lucide-react'
import { cn } from '../../shared/lib/cn'
import { useMediaQuery } from '../../shared/lib/useMediaQuery'
import { EmptyState, Input, PageHeader } from '../../shared/ui'
import { ALL_SCREENS, GROUPS, screenById } from './catalog'
import { ListScreen } from './engine/ListScreen'
import { SettingsPage } from './engine/SettingsPage'
import type { ScreenDef } from './engine/types'
import { useUnsavedGuard } from './engine/useUnsavedGuard'
import { DbMaintenanceScreen } from './screens/DbMaintenanceScreen'
import { LogsScreen } from './screens/LogsScreen'
import { OneClickIpScreen } from './screens/OneClickIpScreen'
import { OverviewScreen } from './screens/OverviewScreen'
import { ResourcesScreen } from './screens/ResourcesScreen'
import { StorageConfigScreen } from './screens/StorageConfigScreen'
import { StreamingScreen } from './screens/StreamingScreen'
import { filterScreens } from './search'

function Detail({ screen, onOpen, onDirty }: { screen: ScreenDef; onOpen: (id: string) => void; onDirty: (d: boolean) => void }): ReactNode {
  switch (screen.kind) {
    case 'settings':
      return <SettingsPage key={screen.id} screen={screen} onDirtyChange={onDirty} />
    case 'list':
      return <ListScreen key={screen.id} def={screen.list} />
    case 'blocked':
      return (
        <EmptyState
          icon={<Construction className="h-8 w-8" />}
          title="Todavía no disponible"
          description={screen.reason}
        />
      )
    case 'custom':
      switch (screen.custom) {
        case 'overview':
          return <OverviewScreen onOpen={onOpen} />
        case 'oneClickIp':
          return <OneClickIpScreen />
        case 'logs':
          return <LogsScreen />
        case 'dbMaintenance':
          return <DbMaintenanceScreen />
        case 'resources':
          return <ResourcesScreen />
        case 'streaming':
          return <StreamingScreen />
        case 'storageConfig':
          return <StorageConfigScreen />
      }
  }
}

export default function SistemaPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [dirty, setDirty] = useState(false)
  const { guard, dialog } = useUnsavedGuard(dirty)
  const desktop = useMediaQuery('(min-width: 768px)')

  const selectedId = params.get('p') ?? (desktop ? 'resumen' : null)
  const screen = screenById(selectedId)
  const open = (id: string | null) =>
    guard(() => {
      setDirty(false)
      setParams(id ? { p: id } : {})
    })

  const results = useMemo(() => (query.trim() ? filterScreens(ALL_SCREENS, query) : null), [query])

  return (
    <div>
      <PageHeader title="Sistema" description="Servidores, parámetros y funciones de la plataforma." />
      <div className="grid gap-6 md:grid-cols-[280px_1fr]">
        <nav aria-label="Ajustes del sistema" className={cn('flex flex-col gap-4', screen ? 'hidden md:flex' : 'flex')}>
          <Input label="Buscar un ajuste" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ej.: contraseña, mapas, correo…" />
          {results ? (
            results.length === 0 ? (
              <p className="text-sm text-muted">Ningún ajuste coincide con «{query}».</p>
            ) : (
              <>
                <p className="text-sm text-muted" aria-live="polite">
                  {results.length} {results.length === 1 ? 'resultado' : 'resultados'}
                </p>
                <ul className="flex flex-col">{results.map((s) => <MenuItem key={s.id} s={s} active={s.id === screen?.id} onOpen={open} />)}</ul>
              </>
            )
          ) : (
            GROUPS.map((g) => (
              <section key={g.id} aria-label={g.title}>
                <h2 className="mb-1 text-sm font-medium text-muted">{g.title}</h2>
                <ul className="flex flex-col">{g.screens.map((s) => <MenuItem key={s.id} s={s} active={s.id === screen?.id} onOpen={open} />)}</ul>
              </section>
            ))
          )}
        </nav>
        <main aria-label="Detalle del ajuste" className={cn('min-w-0', screen ? 'block' : 'hidden md:block')}>
          {screen ? (
            <div>
              <button type="button" onClick={() => open(null)} className="mb-3 inline-flex min-h-touch items-center gap-2 text-sm text-accent md:hidden">
                <ArrowLeft aria-hidden className="h-4 w-4" />
                Todos los ajustes
              </button>
              <h2 className="text-xl font-semibold">{screen.title}</h2>
              {screen.description && <p className="mb-6 mt-1 text-sm text-muted">{screen.description}</p>}
              {!screen.description && <div className="mb-6" />}
              <Detail screen={screen} onOpen={open} onDirty={setDirty} />
            </div>
          ) : (
            <EmptyState icon={<Search className="h-8 w-8" />} title="Elige un ajuste" description="Usa el buscador o el menú para abrir un ajuste." />
          )}
        </main>
      </div>
      {dialog}
    </div>
  )
}

function MenuItem({ s, active, onOpen }: { s: ScreenDef; active: boolean; onOpen: (id: string) => void }) {
  return (
    <li className="border-b border-line">
      <button
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => onOpen(s.id)}
        className={cn('flex min-h-touch w-full items-center justify-between gap-2 py-2 text-left text-sm hover:text-accent', active && 'font-semibold text-accent')}
      >
        <span className="min-w-0 break-words">{s.title}</span>
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
      </button>
    </li>
  )
}
