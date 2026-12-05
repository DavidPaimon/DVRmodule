import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { mockMe, renderApp } from '../../test/utils'

describe('shell', () => {
  it('muestra solo las secciones permitidas, en orden', async () => {
    mockMe({ menu: [{ name: 'server', url: 'x' }, { name: 'guize', url: 'y' }] })
    renderApp('/s/reglas')
    await screen.findByRole('heading', { name: 'Reglas', level: 1 }, { timeout: 15_000 })
    const [sidebar] = screen.getAllByRole('navigation', { name: 'Secciones' })
    expect(within(sidebar!).getAllByRole('link').map((l) => l.textContent).filter((t) => t !== 'DVRmodule')).toEqual(['Reglas', 'Sistema'])
  })

  it('en móvil la barra inferior agrupa el resto en «Más»', async () => {
    mockMe({})
    renderApp('/')
    await screen.findByRole('heading', { name: 'Inicio', level: 1 })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Más' }))
    const drawer = await screen.findByRole('dialog', { name: 'Secciones' })
    expect(within(drawer).getAllByRole('link')).toHaveLength(9)
  })

  it('el buscador filtra todo el menú y Enter abre la primera coincidencia', async () => {
    mockMe({})
    renderApp('/')
    await screen.findByRole('heading', { name: 'Inicio', level: 1 })
    const user = userEvent.setup()
    const box = screen.getAllByRole('combobox', { name: 'Buscar función' })[0]!
    await user.type(box, 'geocerca')
    const options = await screen.findAllByRole('option')
    expect(options.length).toBeGreaterThan(1)
    await user.type(box, 'zzz')
    expect(await screen.findByText(/Sin resultados/)).toBeInTheDocument()
    await user.clear(box)
    await user.type(box, 'resumen de kilometraje{Enter}')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/s/reportes/licheng-summary'))
    expect(await screen.findByRole('button', { name: 'Consultar' }, { timeout: 15_000 })).toBeInTheDocument()
  })

  it('cambia el tema y lo persiste', async () => {
    mockMe({})
    renderApp('/')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /tema oscuro/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('dvr.theme')).toBe('dark')
    await user.click(screen.getByRole('button', { name: /tema claro/ }))
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('cambiar contraseña abre el diálogo placeholder', async () => {
    mockMe({})
    renderApp('/')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Cuenta admin' }))
    await user.click(screen.getByRole('menuitem', { name: /Cambiar contraseña/ }))
    expect(await screen.findByRole('dialog', { name: 'Cambiar contraseña' })).toBeInTheDocument()
  })
})
