import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { featureFor, registeredNames } from '../../../app/featureRegistry'
import { buildMockFleetResponse, buildMockStatusResponse } from '../__mocks__/fleet'
import { normalizeFleet, normalizeStatuses, toMonitorVehicles } from '../data/normalize'
import { VehicleDetail } from '../detail/VehicleDetail'
import { STATUS_COLUMNS, loadVisibleColumns, toCsv } from './columns'
import { StatusTable } from './StatusTable'

const vehicles = toMonitorVehicles(normalizeFleet(buildMockFleetResponse({ size: 60 })), normalizeStatuses(buildMockStatusResponse('*', { size: 60 })))

describe('StatusTable', () => {
  it('pagina, selecciona por placa y ordena por velocidad', async () => {
    const onSelect = vi.fn()
    render(<StatusTable vehicles={vehicles} onSelect={onSelect} pageSize={10} />)
    expect(screen.getAllByRole('row')).toHaveLength(11)
    expect(screen.getByText('1–10 de 60')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getAllByRole('button', { name: new RegExp(vehicles[0]!.plate) })[0]!)
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ plate: vehicles[0]!.plate }))
    await user.click(screen.getByRole('button', { name: 'Velocidad' }))
    expect(screen.getByRole('columnheader', { name: /Velocidad/ })).toHaveAttribute('aria-sort', 'ascending')
  })

  it('las columnas se eligen, exigen al menos una y se recuerdan', async () => {
    render(<StatusTable vehicles={vehicles} />)
    const user = userEvent.setup()
    expect(screen.queryByRole('columnheader', { name: 'Conductor' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Columnas' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByLabelText('Conductor'))
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('columnheader', { name: 'Conductor' })).toBeInTheDocument()
    expect(loadVisibleColumns()).toContain('driver')

    await user.click(screen.getByRole('button', { name: 'Columnas' }))
    for (const box of within(screen.getByRole('dialog')).getAllByRole('checkbox')) if ((box as HTMLInputElement).checked) await user.click(box)
    expect(screen.getByRole('alert')).toHaveTextContent('Elige al menos una columna.')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('estados de carga, error y vacío', () => {
    const { rerender } = render(<StatusTable vehicles={[]} loading />)
    expect(screen.getByRole('status', { name: 'Cargando datos' })).toBeInTheDocument()
    rerender(<StatusTable vehicles={[]} error="Sin red" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Sin red')
    rerender(<StatusTable vehicles={[]} />)
    expect(screen.getByText('Sin vehículos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled()
  })

  it('CSV con BOM, comillas escapadas y una fila por vehículo', () => {
    const v = { ...vehicles[0]!, plate: 'A"B' }
    const csv = toCsv([v, vehicles[1]!], STATUS_COLUMNS.slice(0, 3))
    expect(csv.startsWith('﻿"Placa","Estado","Empresa"')).toBe(true)
    expect(csv).toContain('"A""B"')
    expect(csv.split('\r\n')).toHaveLength(3)
  })
})

describe('VehicleDetail', () => {
  it('muestra estado, posición, rumbo y ACC; pestañas extra y cierre', async () => {
    const v = vehicles.find((x) => x.live.state === 'moving')!
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={queryClient}>
        <VehicleDetail vehicle={v} onClose={onClose} extraTabs={[{ id: 'cmd', label: 'Comandos', render: () => <p>panel comandos</p> }]} />
      </QueryClientProvider>,
    )
    expect(screen.getByRole('heading', { name: v.plate })).toBeInTheDocument()
    expect(screen.getByText('En movimiento')).toBeInTheDocument()
    expect(screen.getByText('Encendido')).toBeInTheDocument()
    expect(screen.getByText(/°/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar posición' })).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Datos' }))
    expect(screen.getByText(v.devIdnos[0]!)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Comandos' }))
    expect(screen.getByText('panel comandos')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cerrar detalle' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('vehículo fuera de línea: último dato, sin velocidad ni rumbo', () => {
    const v = vehicles.find((x) => x.live.state === 'offline')!
    render(<QueryClientProvider client={queryClient}><VehicleDetail vehicle={v} /></QueryClientProvider>)
    expect(screen.getByText('Fuera de línea')).toBeInTheDocument()
    expect(screen.getByText('Último dato')).toBeInTheDocument()
    expect(screen.queryByText('Velocidad')).not.toBeInTheDocument()
  })
})

describe('registro', () => {
  it('registra weizhi y la portada de la sección', () => {
    expect(registeredNames()).toEqual(expect.arrayContaining(['weizhi', 'section:monitoreo']))
    expect(featureFor('weizhi')).toBeDefined()
  })
})
