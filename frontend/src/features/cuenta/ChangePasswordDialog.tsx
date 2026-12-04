import { useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/store'
import { Button, Dialog, PasswordInput, toast } from '../../shared/ui'
import { useCurrentUser } from './api'
import { changePassword, passwordErrorMessage, validatePassword, type PasswordErrors, type PasswordForm } from './password'

const EMPTY: PasswordForm = { oldPwd: '', pwd1: '', pwd2: '' }

export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const flags = useAuth((s) => s.me?.flags ?? {})
  const user = useCurrentUser(open)
  const [form, setForm] = useState<PasswordForm>(EMPTY)
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inflight = useRef(false)

  const strong = flags.enableStrongPassword === 1 || flags.enableStrongPassword === true
  const ignoreCase = flags.ignoreLetterCase === 1 || flags.ignoreLetterCase === true
  const blocked = flags.allowPassword === 1 || flags.allowPassword === true

  const close = () => {
    if (inflight.current) return
    setForm(EMPTY)
    setErrors({})
    setServerError(null)
    onClose()
  }
  const set = (k: keyof PasswordForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setErrors((x) => ({ ...x, [k]: undefined }))
    setServerError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (inflight.current || blocked) return
    const found = validatePassword(form, strong)
    setErrors(found)
    if (Object.keys(found).length) return
    const id = user.data?.id
    if (id === undefined || id === null || id === '') {
      setServerError('No se pudo identificar tu usuario. Cierra este diálogo e inténtalo de nuevo.')
      return
    }
    inflight.current = true
    setBusy(true)
    setServerError(null)
    try {
      await changePassword(form, id, ignoreCase)
      toast.success('Contraseña actualizada.')
      inflight.current = false
      setForm(EMPTY)
      onClose()
    } catch (err) {
      setServerError(passwordErrorMessage(err))
    } finally {
      inflight.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Cambiar contraseña"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="cuenta-pwd-form" loading={busy} disabled={blocked || busy || user.isLoading}>
            Guardar
          </Button>
        </>
      }
    >
      {blocked ? (
        <p className="text-sm text-muted">Tu cuenta no tiene permiso para cambiar la contraseña. Pide a un administrador que lo haga.</p>
      ) : (
        <form id="cuenta-pwd-form" onSubmit={submit} noValidate autoComplete="off" className="flex flex-col gap-4">
          <p className="rounded border border-line p-3 text-sm text-muted">
            La sesión del CMS es compartida entre todos los accesos de esta cuenta. Al cambiar la contraseña, otros
            clientes que usen la misma cuenta (CMSV6, app móvil, otros navegadores) pueden pedir iniciar sesión de nuevo.
          </p>
          <PasswordInput label="Contraseña actual" autoComplete="current-password" maxLength={16} value={form.oldPwd} onChange={set('oldPwd')} error={errors.oldPwd} />
          <PasswordInput
            label="Nueva contraseña"
            autoComplete="new-password"
            maxLength={16}
            value={form.pwd1}
            onChange={set('pwd1')}
            error={errors.pwd1}
            hint={strong ? '8 a 16 caracteres con mayúscula, minúscula, número y símbolo.' : '4 a 16 caracteres, sin espacios.'}
          />
          <PasswordInput label="Confirmar contraseña" autoComplete="new-password" maxLength={16} value={form.pwd2} onChange={set('pwd2')} error={errors.pwd2} />
          {serverError && (
            <p role="alert" className="text-sm text-danger">
              {serverError}
            </p>
          )}
        </form>
      )}
    </Dialog>
  )
}
