import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/server'
import { meBody, renderApp } from '../../test/utils'

interface Opts {
  login?: () => Response | Promise<Response>
}

function contract({ login }: Opts = {}) {
  let signedIn = false
  const calls = { login: 0, bodies: [] as unknown[] }
  server.use(
    http.get('/api/auth/me', () =>
      signedIn ? HttpResponse.json(meBody()) : HttpResponse.json({ code: 'unauthenticated', message: 'x' }, { status: 401 }),
    ),
    http.post('/api/auth/login', async ({ request }) => {
      calls.login++
      calls.bodies.push(await request.json())
      if (login) return login()
      signedIn = true
      return HttpResponse.json({ account: 'admin', csrfToken: 't' })
    }),
  )
  return calls
}

async function setup(opts?: Opts) {
  const calls = contract(opts)
  const user = userEvent.setup()
  renderApp('/login')
  const account = await screen.findByLabelText('Usuario')
  const password = screen.getByLabelText('Contraseña')
  return { calls, user, account, password }
}

describe('LoginPage', () => {
  it('enfoca el usuario y entra con Enter, llevando al destino de retorno', async () => {
    const calls = contract()
    renderApp('/login?next=%2Fs%2Freportes%2Flicheng-summary')
    const account = await screen.findByLabelText('Usuario')
    expect(account).toHaveFocus()
    const user = userEvent.setup()
    await user.type(account, 'admin')
    await user.type(screen.getByLabelText('Contraseña'), 'secreto{Enter}')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/s/reportes/licheng-summary'))
    expect(calls.bodies).toEqual([{ account: 'admin', password: 'secreto' }])
  })

  it('ignora destinos de retorno externos', async () => {
    contract()
    renderApp('/login?next=%2F%2Fevil.com')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Usuario'), 'admin')
    await user.type(screen.getByLabelText('Contraseña'), 'x{Enter}')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/))
  })

  it('doble clic = una sola petición', async () => {
    const { calls, user, account, password } = await setup({
      login: async () => {
        await delay(150)
        return HttpResponse.json({ account: 'admin', csrfToken: 't' })
      },
    })
    await user.type(account, 'admin')
    await user.type(password, 'x')
    const button = screen.getByRole('button', { name: 'Entrar' })
    await user.dblClick(button)
    await user.click(button)
    expect(calls.login).toBe(1)
    expect(button).toBeDisabled()
  }, 30_000)

  it('valida campos vacíos sin llamar al servidor y enfoca el primero', async () => {
    const { calls, user, account } = await setup()
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(screen.getByText('Escribe tu usuario.')).toBeInTheDocument()
    expect(account).toHaveAttribute('aria-invalid', 'true')
    expect(account).toHaveFocus()
    expect(calls.login).toBe(0)
  })

  it('credenciales malas: aviso, contraseña vacía y foco en ella', async () => {
    const { user, account, password } = await setup({
      login: () => HttpResponse.json({ code: 'invalid_credentials', message: 'x' }, { status: 401 }),
    })
    await user.type(account, 'admin')
    await user.type(password, 'mala{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.')
    expect(password).toHaveValue('')
    expect(password).toHaveFocus()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })

  it('demasiados intentos: cuenta atrás y vuelve a habilitar', async () => {
    const { user, account, password } = await setup({
      login: () => HttpResponse.json({ code: 'too_many_attempts', message: 'x', retryAfter: 2 }, { status: 429 }),
    })
    await user.type(account, 'admin')
    await user.type(password, 'x{Enter}')
    const button = await screen.findByRole('button', { name: 'Reintentar en 2 s' })
    expect(button).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Demasiados intentos')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled(), { timeout: 4000 })
  })

  it('servidor no disponible (502)', async () => {
    const { user, account, password } = await setup({
      login: () => HttpResponse.json({ code: 'upstream_unavailable', message: 'x' }, { status: 502 }),
    })
    await user.type(account, 'admin')
    await user.type(password, 'x{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('no está disponible')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('sin red', async () => {
    const { user, account, password } = await setup({ login: () => HttpResponse.error() })
    await user.type(account, 'admin')
    await user.type(password, 'x{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión')
  })

  it('recuerda el usuario pero nunca la contraseña', async () => {
    const { user, account, password } = await setup()
    await user.type(account, 'admin')
    await user.type(password, 'secreto')
    await user.click(screen.getByLabelText('Recordar usuario'))
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(localStorage.getItem('dvr.account')).toBe('admin'))
    expect(JSON.stringify({ ...localStorage })).not.toContain('secreto')
  })

  it('precarga el usuario recordado y enfoca la contraseña', async () => {
    localStorage.setItem('dvr.account', 'maria')
    contract()
    renderApp('/login')
    expect(await screen.findByLabelText('Usuario')).toHaveValue('maria')
    expect(screen.getByLabelText('Contraseña')).toHaveFocus()
  })

  it('mostrar y ocultar contraseña', async () => {
    const { user, password } = await setup()
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute('aria-pressed', 'true')
  })
})
