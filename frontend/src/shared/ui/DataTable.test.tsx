import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DataTable, type Column } from './DataTable'

interface Row {
  id: string
  name: string
  km: number
}
const columns: Column<Row>[] = [
  { key: 'name', header: 'Vehículo', render: (r) => r.name, sortValue: (r) => r.name, primary: true },
  { key: 'km', header: 'Kilómetros', render: (r) => `${r.km} km`, sortValue: (r) => r.km },
]
const rows: Row[] = Array.from({ length: 25 }, (_, i) => ({ id: String(i), name: `Bus ${String(i).padStart(2, '0')}`, km: (i * 7) % 25 }))
const props = { columns, rowKey: (r: Row) => r.id, caption: 'Flota' }

afterEach(() => vi.restoreAllMocks())

describe('DataTable', () => {
  it('pagina de a 10 y navega', async () => {
    render(<DataTable {...props} rows={rows} />)
    expect(screen.getAllByRole('row')).toHaveLength(11)
    expect(screen.getByText('1–10 de 25')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(screen.getByText('21–25 de 25')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled()
  })

  it('ordena ascendente, descendente y vuelve al original, con aria-sort', async () => {
    render(<DataTable {...props} rows={rows} />)
    const user = userEvent.setup()
    const header = screen.getByRole('columnheader', { name: /Kilómetros/ })
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    expect(within(screen.getAllByRole('row')[1]!).getByText('0 km')).toBeInTheDocument()
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'descending')
    expect(within(screen.getAllByRole('row')[1]!).getByText('24 km')).toBeInTheDocument()
    await user.click(within(header).getByRole('button'))
    expect(header).not.toHaveAttribute('aria-sort')
  })

  it('estados vacío, carga y error con reintento', async () => {
    const onRetry = vi.fn()
    const { rerender } = render(<DataTable {...props} rows={[]} emptyTitle="No hay vehículos" />)
    expect(screen.getByText('No hay vehículos')).toBeInTheDocument()
    rerender(<DataTable {...props} rows={[]} loading />)
    expect(screen.getByRole('status', { name: 'Cargando datos' })).toBeInTheDocument()
    rerender(<DataTable {...props} rows={rows} error="Falló la carga" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Falló la carga')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('en móvil se muestra como tarjetas, sin tabla', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (q) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
    )
    render(<DataTable {...props} rows={rows.slice(0, 3)} />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Flota' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(list).getAllByText('Kilómetros')).toHaveLength(3)
  })
})
