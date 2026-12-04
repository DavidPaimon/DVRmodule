import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, LogOut, User } from 'lucide-react'
import { Button, Dialog } from '../../shared/ui'
import { useAuth } from '../auth/store'

export function UserMenu() {
  const account = useAuth((s) => s.me?.account ?? '')
  const signOut = useAuth((s) => s.signOut)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [pwd, setPwd] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item = 'flex min-h-touch w-full items-center gap-3 px-4 text-left text-sm hover:bg-subtle'

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cuenta ${account}`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-touch items-center gap-2 rounded px-2 hover:bg-subtle"
      >
        <User aria-hidden className="h-5 w-5" />
        <span className="hidden max-w-[10rem] truncate text-sm md:inline">{account}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-pop">
          <p className="truncate px-4 py-2 text-xs text-muted">{account}</p>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={() => {
              setOpen(false)
              setPwd(true)
            }}
          >
            <KeyRound aria-hidden className="h-4 w-4" /> Cambiar contraseña
          </button>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={async () => {
              setOpen(false)
              await signOut()
              navigate('/login', { replace: true })
            }}
          >
            <LogOut aria-hidden className="h-4 w-4" /> Cerrar sesión
          </button>
        </div>
      )}
      <Dialog
        open={pwd}
        onClose={() => setPwd(false)}
        title="Cambiar contraseña"
        footer={<Button onClick={() => setPwd(false)}>Entendido</Button>}
      >
        <p className="text-sm text-muted">Esta opción estará disponible próximamente.</p>
      </Dialog>
    </div>
  )
}
