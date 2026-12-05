import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { mockMe, renderApp } from '../../test/utils'

describe('portada de Reportes', () => {
  it('lista los reportes agrupados y el buscador filtra', async () => {
    mockMe({})
    renderApp('/s/reportes')
    expect(await screen.findByRole('heading', { name: 'Reportes', level: 1 }, { timeout: 20_000 })).toBeInTheDocument()
    const search = screen.getByRole('searchbox', { name: 'Buscar un reporte' })
    expect(screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/s/reportes/')).length).toBeGreaterThan(30)
    await userEvent.setup().type(search, 'kilometraje')
    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/s/reportes/'))
    expect(links.length).toBeGreaterThan(0)
    expect(links.length).toBeLessThan(15)
    expect(within(links[0]!).getByText(/ilometraje/i)).toBeInTheDocument()
  })

  it('sin coincidencias sugiere otras palabras', async () => {
    mockMe({})
    renderApp('/s/reportes')
    await userEvent.setup().type(await screen.findByRole('searchbox'), 'zzzz')
    expect(await screen.findByText('Ningún reporte coincide')).toBeInTheDocument()
  })

  it('una hoja de reportes abre el motor con sus filtros', async () => {
    mockMe({})
    renderApp('/s/reportes/licheng-dayMonth-detail')
    expect(await screen.findByRole('button', { name: 'Consultar' }, { timeout: 15_000 })).toBeInTheDocument()
    expect(screen.getByText('Elige los filtros y consulta')).toBeInTheDocument()
  })
})
