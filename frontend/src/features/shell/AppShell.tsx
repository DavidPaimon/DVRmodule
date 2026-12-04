import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Inbox, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from 'lucide-react'
import { ErrorBoundary } from '../../app/ErrorBoundary'
import { cn } from '../../shared/lib/cn'
import { Dialog, Drawer, EmptyState, IconButton, Skeleton, ToastViewport } from '../../shared/ui'
import { Button } from '../../shared/ui'
import { FunctionSearch } from '../navigation/FunctionSearch'
import { sectionPath, type Section } from '../navigation/menuMap'
import { useSections } from '../navigation/useSections'
import { BrandIcon, SECTION_ICON } from './sectionIcons'
import { useTheme } from './theme'
import { UserMenu } from './UserMenu'

const COLLAPSE_KEY = 'dvr.sidebar'
const MAX_BOTTOM = 5

function SectionLink({ s, collapsed, bottom, onClick }: { s: Section; collapsed?: boolean; bottom?: boolean; onClick?: () => void }) {
  const Icon = SECTION_ICON[s.id]
  return (
    <NavLink
      to={sectionPath(s.id)}
      end={s.id === 'inicio'}
      onClick={onClick}
      aria-label={collapsed || bottom ? s.label : undefined}
      title={collapsed ? s.label : undefined}
      className={({ isActive }) =>
        cn(
          'flex items-center rounded text-sm',
          bottom ? 'min-h-[56px] min-w-0 flex-1 flex-col justify-center gap-0.5 px-1 text-xs' : 'min-h-touch gap-3 px-3',
          collapsed && 'justify-center',
          isActive ? 'bg-subtle font-semibold text-fg' : 'text-muted hover:bg-subtle hover:text-fg',
        )
      }
    >
      <Icon aria-hidden className="h-5 w-5 shrink-0" />
      {!collapsed && <span className={cn(bottom && 'max-w-full truncate')}>{bottom ? s.short : s.label}</span>}
    </NavLink>
  )
}

export function AppShell() {
  const sections = useSections()
  const { theme, toggle } = useTheme()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [more, setMore] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      } catch {
        // Preferencia opcional.
      }
      return !c
    })
  }

  const overflow = sections.length > MAX_BOTTOM
  const bottom = overflow ? sections.slice(0, MAX_BOTTOM - 1) : sections

  return (
    <div className="flex h-full min-h-screen">
      <aside
        className={cn('hidden shrink-0 flex-col gap-1 border-r border-line bg-surface p-2 md:flex', collapsed ? 'w-16' : 'w-60')}
      >
        <Link to="/" className="flex min-h-touch items-center gap-2 px-3 font-semibold" aria-label="DVRmodule, ir al inicio">
          <BrandIcon aria-hidden className="h-5 w-5 shrink-0" />
          {!collapsed && <span>DVRmodule</span>}
        </Link>
        <nav aria-label="Secciones" className="mt-2 flex flex-1 flex-col gap-1 overflow-y-auto">
          {sections.map((s) => (
            <SectionLink key={s.id} s={s} collapsed={collapsed} />
          ))}
        </nav>
        <IconButton
          label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
          aria-expanded={!collapsed}
          onClick={toggleCollapsed}
          icon={collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          className="self-end"
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-surface px-3 py-1.5">
          <Link to="/" className="flex min-h-touch items-center gap-2 font-semibold md:hidden" aria-label="DVRmodule, ir al inicio">
            <BrandIcon aria-hidden className="h-5 w-5" />
          </Link>
          <div className="hidden max-w-md flex-1 md:block">
            <FunctionSearch />
          </div>
          <div className="flex-1 md:hidden" />
          <IconButton className="md:hidden" label="Buscar función" onClick={() => setSearchOpen(true)} icon={<Search className="h-5 w-5" />} />
          <IconButton
            label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            onClick={toggle}
            icon={theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          />
          <UserMenu />
        </header>

        <main className="min-w-0 max-w-full flex-1 overflow-x-hidden px-4 py-6 pb-24 md:px-8 md:pb-8">
          {sections.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-8 w-8" />}
              title="Tu cuenta no tiene funciones asignadas"
              description="Pide a un administrador que te asigne permisos."
            />
          ) : (
            <ErrorBoundary key={location.pathname}>
              <Suspense fallback={<Skeleton className="h-8 w-48" />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          )}
        </main>
      </div>

      {sections.length > 0 && (
        <nav
          aria-label="Secciones"
          className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {bottom.map((s) => (
            <SectionLink key={s.id} s={s} bottom />
          ))}
          {overflow && (
            <button
              type="button"
              onClick={() => setMore(true)}
              className="flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded px-1 text-xs text-muted hover:bg-subtle"
            >
              <Menu aria-hidden className="h-5 w-5" />
              Más
            </button>
          )}
        </nav>
      )}

      <Drawer open={more} onClose={() => setMore(false)} title="Secciones">
        <div className="flex flex-col gap-1 p-2">
          {sections.map((s) => (
            <SectionLink key={s.id} s={s} onClick={() => setMore(false)} />
          ))}
        </div>
      </Drawer>

      <Dialog open={searchOpen} onClose={() => setSearchOpen(false)} title="Buscar función" footer={<Button variant="secondary" onClick={() => setSearchOpen(false)}>Cerrar</Button>}>
        <FunctionSearch autoFocus onDone={() => setSearchOpen(false)} />
      </Dialog>
      <ToastViewport />
    </div>
  )
}
