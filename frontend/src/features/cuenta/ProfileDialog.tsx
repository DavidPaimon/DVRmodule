import { useAuth } from '../auth/store'
import { Button, Dialog } from '../../shared/ui'
import { useCurrentUser } from './api'

const yes = (v: unknown) => v === 1 || v === true || v === '1'

export function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useAuth((s) => s.me)
  const user = useCurrentUser(open)
  const flags = me?.flags ?? {}
  const rows: [string, string][] = [
    ['Cuenta', me?.account ?? ''],
    ['Nombre', user.data?.nm || (user.isLoading ? 'Cargando…' : 'No disponible')],
    ['Rol', yes(flags.isAdmin) ? 'Administrador' : yes(flags.isMaster) ? 'Cuenta principal' : 'Usuario'],
    ['Versión del servidor', me?.serverVersion || 'No disponible'],
  ]
  return (
    <Dialog open={open} onClose={onClose} title="Mi perfil" footer={<Button onClick={onClose}>Cerrar</Button>}>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-[10rem_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-muted">El tema claro u oscuro se cambia con el botón de la cabecera. Idioma: español.</p>
    </Dialog>
  )
}
