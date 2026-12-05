import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { cms } from '../../shared/api/cms'
import { server } from '../../test/server'
import { mockMe, renderApp } from '../../test/utils'

const loc = () => screen.getByTestId('location')

describe('guard de rutas y sesión', () => {
  it('sin sesión redirige a /login conservando la ruta de retorno', async () => {
    mockMe(null)
    renderApp('/s/reportes/licheng-summary?x=1')
    await screen.findByLabelText('Usuario')
    expect(loc()).toHaveTextContent('/login?next=%2Fs%2Freportes%2Flicheng-summary%3Fx%3D1')
  })

  it('con sesión muestra la función solicitada', async () => {
    mockMe({})
    renderApp('/s/reportes/licheng-summary')
    expect(await screen.findByRole('heading', { name: 'Resumen de kilometraje' }, { timeout: 20_000 })).toBeInTheDocument()
    expect(screen.getByText('En construcción')).toBeInTheDocument()
  }, 30_000)

  it('/login con sesión activa redirige al destino', async () => {
    mockMe({})
    renderApp('/login?next=%2Fs%2Fsistema')
    expect(await screen.findByRole('heading', { name: 'Sistema', level: 1 }, { timeout: 20_000 })).toBeInTheDocument()
    await waitFor(() => expect(loc()).toHaveTextContent('/s/sistema'))
  }, 30_000)

  it('/me caído muestra error con reintento que recupera', async () => {
    server.use(http.get('/api/auth/me', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'Caído' }, { status: 502 })))
    renderApp('/')
    expect(await screen.findByText('No pudimos conectar')).toBeInTheDocument()
    mockMe({})
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Inicio', level: 1 })).toBeInTheDocument()
  })

  it('/me con cuerpo no JSON se trata como error controlado', async () => {
    server.use(http.get('/api/auth/me', () => new HttpResponse('<html>', { status: 200 })))
    renderApp('/')
    expect(await screen.findByText('No pudimos conectar')).toBeInTheDocument()
  })

  it('401 de la pasarela vuelve al login con aviso de sesión vencida', async () => {
    mockMe({})
    server.use(http.get('/api/cms/StandardApiAction_x', () => HttpResponse.json({ code: 'session_expired', message: 'x' }, { status: 401 })))
    renderApp('/s/sistema')
    await screen.findByRole('heading', { name: 'Sistema', level: 1 })
    await act(async () => {
      await cms('StandardApiAction_x').catch(() => {})
    })
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument()
    expect(loc()).toHaveTextContent('/login?next=%2Fs%2Fsistema')
    expect(screen.getByText(/Tu sesión venció/)).toBeInTheDocument()
  })

  it('cerrar sesión llama a logout y lleva al login', async () => {
    mockMe({})
    let logouts = 0
    server.use(http.post('/api/auth/logout', () => {
      logouts++
      return new HttpResponse(null, { status: 204 })
    }))
    document.cookie = 'dvr_csrf=t; Path=/'
    renderApp('/')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Cuenta admin' }))
    await user.click(screen.getByRole('menuitem', { name: /Cerrar sesión/ }))
    await screen.findByLabelText('Usuario')
    expect(logouts).toBe(1)
    expect(loc()).toHaveTextContent('/login')
  })

  it('menú vacío: estado vacío en vez de pantalla en blanco', async () => {
    mockMe({ menu: [], privileges: [] })
    renderApp('/')
    expect(await screen.findByText('Tu cuenta no tiene funciones asignadas')).toBeInTheDocument()
  })

  it('privilegios vacíos con menú: manda el menú del servidor', async () => {
    mockMe({ privileges: [] })
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Inicio', level: 1 })).toBeInTheDocument()
  })

  it('ruta inexistente y función no permitida muestran 404 dentro del shell', async () => {
    mockMe({ menu: [{ name: 'guize', lang: 'Reglas' , url: 'x'}] })
    renderApp('/s/reportes/licheng-summary')
    expect(await screen.findByText('Página no encontrada')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Reglas' }).length).toBeGreaterThan(0)
  })
})
