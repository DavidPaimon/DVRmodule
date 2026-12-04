import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../shared/api/ApiError'
import { Button, Checkbox, Input, PasswordInput } from '../../shared/ui'
import { login, fetchMe } from './api'
import { safeNext } from './nextPath'
import { FullScreenSpinner } from './FullScreenSpinner'
import { useSessionBootstrap } from './useSessionBootstrap'
import { useAuth } from './store'

const REMEMBER_KEY = 'dvr.account'

function loadRemembered(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? ''
  } catch {
    return ''
  }
}

function describe(e: unknown): string {
  if (!(e instanceof ApiError)) return 'No se pudo iniciar sesión. Inténtalo de nuevo.'
  switch (e.code) {
    case 'invalid_credentials':
      return 'Usuario o contraseña incorrectos.'
    case 'too_many_attempts':
      return 'Demasiados intentos fallidos.'
    case 'upstream_unavailable':
      return 'El servidor de videovigilancia no está disponible. Inténtalo en unos minutos.'
    case 'network':
      return 'Sin conexión. Revisa tu red e inténtalo de nuevo.'
    case 'timeout':
      return 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
    default:
      return e.message || 'No se pudo iniciar sesión. Inténtalo de nuevo.'
  }
}

export function LoginPage() {
  const remembered = useRef(loadRemembered()).current
  const [account, setAccount] = useState(remembered)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(remembered !== '')
  const [fieldErrors, setFieldErrors] = useState<{ account?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(0)
  const inFlight = useRef(false)
  const accountRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const sessionExpired = useAuth((s) => s.sessionExpired)
  const signedIn = useAuth((s) => s.signedIn)

  useEffect(() => {
    ;(remembered ? passwordRef : accountRef).current?.focus()
  }, [remembered])

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (inFlight.current || wait > 0) return
    const user = account.trim()
    const errors = {
      account: user ? undefined : 'Escribe tu usuario.',
      password: password ? undefined : 'Escribe tu contraseña.',
    }
    setFieldErrors(errors)
    if (errors.account || errors.password) {
      setFormError(null)
      ;(errors.account ? accountRef : passwordRef).current?.focus()
      return
    }

    inFlight.current = true
    setSubmitting(true)
    setFormError(null)
    try {
      await login(user, password)
      const me = await fetchMe()
      try {
        if (remember) localStorage.setItem(REMEMBER_KEY, user)
        else localStorage.removeItem(REMEMBER_KEY)
      } catch {
        // Recordar usuario es opcional.
      }
      signedIn(me)
      navigate(next, { replace: true })
    } catch (err) {
      setFormError(describe(err))
      if (err instanceof ApiError && err.code === 'too_many_attempts') setWait(err.retryAfter ?? 60)
      if (err instanceof ApiError && err.code === 'invalid_credentials') {
        setPassword('')
        passwordRef.current?.focus()
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <form onSubmit={onSubmit} noValidate className="flex w-full max-w-sm flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold">DVRmodule</h1>
          <p className="mt-1 text-sm text-muted">Inicia sesión para ver tu flota.</p>
        </div>

        {sessionExpired && (
          <p role="status" className="text-sm text-warning">
            Tu sesión venció. Vuelve a iniciar sesión para continuar.
          </p>
        )}

        <Input
          ref={accountRef}
          label="Usuario"
          name="account"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          error={fieldErrors.account}
        />
        <PasswordInput
          ref={passwordRef}
          label="Contraseña"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />
        <Checkbox label="Recordar usuario" checked={remember} onChange={(e) => setRemember(e.target.checked)} />

        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}

        <Button type="submit" loading={submitting} disabled={wait > 0}>
          {submitting ? 'Entrando…' : wait > 0 ? `Reintentar en ${wait} s` : 'Entrar'}
        </Button>
      </form>
    </main>
  )
}

/** Si ya hay sesión, salta el login; mientras /me responde, espera. */
export function LoginRoute() {
  useSessionBootstrap()
  const status = useAuth((s) => s.status)
  const [params] = useSearchParams()
  if (status === 'authenticated') return <Navigate to={safeNext(params.get('next'))} replace />
  if (status === 'idle' || status === 'loading') return <FullScreenSpinner label="Conectando con el servidor…" />
  return <LoginPage />
}
