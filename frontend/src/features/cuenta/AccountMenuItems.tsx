import { Bell, FolderDown, HelpCircle, KeyRound, UserRound } from 'lucide-react'
import { useAuth } from '../auth/store'
import { ChangePasswordDialog } from './ChangePasswordDialog'
import { DownloadsDialog } from './DownloadsDialog'
import { HelpDialog } from './HelpDialog'
import { NoticesDialog } from './NoticesDialog'
import { ProfileDialog } from './ProfileDialog'
import { badgeText, useNotices } from './notices'

export type AccountPanel = 'perfil' | 'password' | 'avisos' | 'descargas' | 'ayuda' | null

/** Globo de avisos sin leer para el botón de la cuenta. Sondea cada 2 min (pausado con la pestaña oculta). */
export function UnreadBadge() {
  const { unread } = useNotices()
  if (!unread) return null
  return (
    <span className="absolute -right-0.5 -top-0.5 min-w-[1.1rem] rounded-full bg-accent px-1 text-center text-[11px] leading-[1.1rem] text-accent-fg">
      <span className="sr-only">{unread} avisos sin leer</span>
      <span aria-hidden>{badgeText(unread)}</span>
    </span>
  )
}

/** Opciones del menú de usuario (perfil, avisos, descargas, contraseña, ayuda). */
export function AccountMenuItems({ itemClass, onPick }: { itemClass: string; onPick: (p: AccountPanel) => void }) {
  const { unread } = useNotices()
  const canChangePwd = useAuth((s) => !(s.me?.flags?.allowPassword === 1 || s.me?.flags?.allowPassword === true))
  const pick = (p: AccountPanel) => () => onPick(p)
  return (
    <>
      <button role="menuitem" type="button" className={itemClass} onClick={pick('perfil')}>
        <UserRound aria-hidden className="h-4 w-4" /> Mi perfil
      </button>
      <button role="menuitem" type="button" className={itemClass} onClick={pick('avisos')}>
        <Bell aria-hidden className="h-4 w-4" /> Avisos{unread > 0 && <span className="ml-auto text-xs text-muted">{unread} sin leer</span>}
      </button>
      <button role="menuitem" type="button" className={itemClass} onClick={pick('descargas')}>
        <FolderDown aria-hidden className="h-4 w-4" /> Centro de descargas
      </button>
      {canChangePwd && (
        <button role="menuitem" type="button" className={itemClass} onClick={pick('password')}>
          <KeyRound aria-hidden className="h-4 w-4" /> Cambiar contraseña
        </button>
      )}
      <button role="menuitem" type="button" className={itemClass} onClick={pick('ayuda')}>
        <HelpCircle aria-hidden className="h-4 w-4" /> Ayuda
      </button>
    </>
  )
}

/** Diálogos de la cuenta; se montan fuera del menú para sobrevivir a su cierre. */
export function AccountDialogs({ panel, onClose }: { panel: AccountPanel; onClose: () => void }) {
  return (
    <>
      <ProfileDialog open={panel === 'perfil'} onClose={onClose} />
      <NoticesDialog open={panel === 'avisos'} onClose={onClose} />
      <DownloadsDialog open={panel === 'descargas'} onClose={onClose} />
      <ChangePasswordDialog open={panel === 'password'} onClose={onClose} />
      <HelpDialog open={panel === 'ayuda'} onClose={onClose} />
    </>
  )
}
