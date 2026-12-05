import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AssignmentTab } from './AssignmentTab'
import { cmsError, mockCms, renderWithProviders, vehiclesBody } from './testkit'

const rules = {
  result: 0,
  ruleList: [
    { id: 1, name: 'Fatiga flota', type: 1 },
    { id: 2, name: 'Límite almacén', type: 4 },
    { id: 3, name: 'Regla huérfana', type: 999 },
  ],
  myRuleList: [{ id: 1 }],
}

describe('AssignmentTab: por vehículo', () => {
  it('elige vehículo, marca reglas, confirma y guarda el conjunto; doble clic = una petición', async () => {
    mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
    mockCms('StandardVehicleRuleAction_loadRulesByVehicle', rules)
    const save = mockCms('StandardVehicleRuleAction_saveVehicleRulePermit', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<AssignmentTab />)
    expect(screen.getByText('Elige un vehículo')).toBeInTheDocument()
    await user.click(await screen.findByLabelText('ABC-123'))
    expect(await screen.findByLabelText('Fatiga flota')).toBeChecked()
    expect(screen.getByLabelText('Límite almacén')).not.toBeChecked()
    expect(screen.getByLabelText('Regla huérfana')).toBeInTheDocument()
    await user.click(screen.getByLabelText('Límite almacén'))
    await user.click(screen.getByRole('button', { name: 'Guardar reglas de ABC-123' }))
    expect(screen.getByText(/Reemplaza las que tiene ahora/)).toBeInTheDocument()
    expect(save).toHaveLength(0)
    await user.dblClick(screen.getByRole('button', { name: 'Sí, guardar' }))
    expect(await screen.findByText('Se guardaron 2 reglas para ABC-123.')).toBeInTheDocument()
    expect(save).toHaveLength(1)
    expect(save[0]!.url.searchParams.get('vehiIdno')).toBe('ABC-123')
    expect(save[0]!.body).toEqual({ permits: '1,2' })
  })

  it('no permite guardar sin ninguna regla marcada', async () => {
    mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
    mockCms('StandardVehicleRuleAction_loadRulesByVehicle', { ...rules, myRuleList: [] })
    const user = userEvent.setup()
    renderWithProviders(<AssignmentTab />)
    await user.click(await screen.findByLabelText('ABC-123'))
    await screen.findByLabelText('Fatiga flota')
    expect(screen.getByRole('button', { name: 'Guardar reglas de ABC-123' })).toBeDisabled()
    expect(screen.getByText('Marca al menos una regla para poder guardar.')).toBeInTheDocument()
  })

  it('un error del CMS al guardar se muestra y conserva la selección', async () => {
    mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
    mockCms('StandardVehicleRuleAction_loadRulesByVehicle', rules)
    mockCms('StandardVehicleRuleAction_saveVehicleRulePermit', cmsError, 400)
    const user = userEvent.setup()
    renderWithProviders(<AssignmentTab />)
    await user.click(await screen.findByLabelText('ABC-123'))
    await screen.findByLabelText('Fatiga flota')
    await user.click(screen.getByRole('button', { name: 'Guardar reglas de ABC-123' }))
    await user.click(screen.getByRole('button', { name: 'Sí, guardar' }))
    expect(await screen.findByText('El CMS rechazó la operación.')).toBeInTheDocument()
    expect(screen.getByLabelText('Fatiga flota')).toBeChecked()
  })

  it('filtra vehículos por empresa y por texto', async () => {
    mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
    const user = userEvent.setup()
    renderWithProviders(<AssignmentTab />)
    await screen.findByLabelText('XYZ-999')
    await user.selectOptions(screen.getByLabelText('Empresa'), 'Empresa Uno')
    expect(screen.queryByLabelText('XYZ-999')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Empresa'), 'Todas las empresas')
    await user.type(screen.getByLabelText('Buscar por placa o ID'), 'xyz')
    expect(screen.queryByLabelText('ABC-123')).toBeNull()
    expect(screen.getByLabelText('XYZ-999')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Buscar por placa o ID'))
    await user.type(screen.getByLabelText('Buscar por placa o ID'), 'zzz')
    expect(screen.getByText('Ningún vehículo coincide con la búsqueda.')).toBeInTheDocument()
  })
})

describe('AssignmentTab: asignaciones actuales', () => {
  const open = async () => {
    mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
    const user = userEvent.setup()
    renderWithProviders(<AssignmentTab />)
    await user.click(screen.getByRole('tab', { name: 'Asignaciones actuales' }))
    return user
  }

  it('estado vacío', async () => {
    mockCms('StandardVehicleRuleAction_loadCustomizeVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    await open()
    expect(await screen.findByText('Aún no hay reglas asignadas a vehículos')).toBeInTheDocument()
  })

  it('lista y quita una asignación con confirmación; doble clic = una petición', async () => {
    mockCms('StandardVehicleRuleAction_loadCustomizeVehicleRules', {
      result: 0,
      infos: [{ id: 9, vehicle: { vehiIDNO: 'ABC-123' }, rule: { name: 'Fatiga flota', type: 1 } }],
      pagination: { totalRecords: 1 },
    })
    const del = mockCms('StandardVehicleRuleAction_delCustomizeVehicleRules', { result: 0 })
    const user = await open()
    expect(await screen.findByText('Conducción fatigada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar Fatiga flota de ABC-123' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('«Fatiga flota» del vehículo ABC-123')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Quitar regla' }))
    expect(await screen.findByText('Se quitó «Fatiga flota» del vehículo ABC-123.')).toBeInTheDocument()
    expect(del).toHaveLength(1)
    expect(del[0]!.url.searchParams.get('id')).toBe('9')
  })

  it('error del servidor con reintento', async () => {
    mockCms('StandardVehicleRuleAction_loadCustomizeVehicleRules', cmsError, 400)
    await open()
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})
