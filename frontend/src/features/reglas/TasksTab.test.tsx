import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { TasksTab } from './TasksTab'
import { cmsError, mockCms, renderWithProviders } from './testkit'
import { fromServer, fromServerDate, toServer, toServerDate } from './upgradeSchema'

const row = { id: 3, nm: 'Firmware 2.1', vsr: '2.1.0', vid: '' }

describe('TasksTab', () => {
  it('estado vacío y error', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    renderWithProviders(<TasksTab />)
    expect(await screen.findByText('Aún no hay tareas de actualización')).toBeInTheDocument()
  })

  it('error del servidor', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', cmsError, 400)
    renderWithProviders(<TasksTab />)
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
  })

  it('crea una tarea: exige una versión, valida fechas y puertos, y envía con prefijo data.', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const merge = mockCms('StandardUpgradeAction_mergeUpgrade', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva tarea/ }))
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'Firmware 3')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('Indica la versión de destino o la versión interna.')).toBeInTheDocument()
    expect(merge).toHaveLength(0)
    await user.type(screen.getByLabelText('Versión de destino'), '3.0.0')
    await user.click(screen.getByText('Más opciones'))
    await user.type(screen.getByLabelText('Puerto TCP'), '70000')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('Debe ser como máximo 65535.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Puerto TCP'))
    await user.type(screen.getByLabelText('Puerto TCP'), '8080')
    await user.type(screen.getByLabelText('Contraseña de descarga'), 'secreta')
    expect(screen.getByLabelText('Contraseña de descarga')).toHaveAttribute('type', 'password')
    await user.dblClick(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(await screen.findByText('Tarea «Firmware 3» creada.')).toBeInTheDocument()
    expect(merge).toHaveLength(1)
    expect(merge[0]!.body).toMatchObject({ 'data.name': 'Firmware 3', 'data.soft': '3.0.0', 'data.tcpPort': '8080', 'data.dPwd': 'secreta' })
    expect(String(merge[0]!.body!['data.begin'])).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:00$/)
  })

  it('el fin no puede ser anterior al inicio', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva tarea/ }))
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'X')
    await user.type(screen.getByLabelText('Versión interna de destino'), '12')
    await user.clear(screen.getByLabelText('Fin'))
    await user.type(screen.getByLabelText('Fin'), '2000-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('El fin no puede ser anterior al inicio.')).toBeInTheDocument()
  })

  it('edita sin mostrar la contraseña y la conserva si no se cambia', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [row], pagination: { totalRecords: 1 } })
    mockCms('StandardUpgradeAction_findUpgrade', { result: 0, info: { name: 'Firmware 2.1', soft: '2.1.0', softInner: '', begin: '2026-01-01 08:00:00', end: '2026-01-02 09:30:00', dPwd: 'vieja', tcpPort: 21 } })
    const merge = mockCms('StandardUpgradeAction_mergeUpgrade', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: 'Editar Firmware 2.1' }))
    expect(await screen.findByLabelText('Nombre de la tarea')).toHaveValue('Firmware 2.1')
    expect(screen.getByLabelText('Inicio')).toHaveValue('2026-01-01T08:00')
    await user.click(screen.getByText('Más opciones'))
    expect(screen.getByLabelText('Contraseña de descarga')).toHaveValue('')
    expect(document.body.textContent).not.toContain('vieja')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Tarea «Firmware 2.1» actualizada.')).toBeInTheDocument()
    expect(merge[0]!.body).toMatchObject({ 'data.id': 3, 'data.dPwd': 'vieja', 'data.end': '2026-01-02 09:30:00' })
  })

  it('borra con confirmación que nombra la tarea; doble clic = una petición', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [row], pagination: { totalRecords: 1 } })
    const del = mockCms('StandardUpgradeAction_deleteUpgrade', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: 'Borrar Firmware 2.1' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('«Firmware 2.1»')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Borrar tarea' }))
    expect(await screen.findByText('Tarea «Firmware 2.1» borrada.')).toBeInTheDocument()
    expect(del).toHaveLength(1)
    expect(del[0]!.url.searchParams.get('id')).toBe('3')
  })
})

describe('upgradeSchema', () => {
  it('convierte fechas entre servidor y navegador', () => {
    expect(toServerDate('2026-03-04T05:06')).toBe('2026-03-04 05:06:00')
    expect(fromServerDate('2026-03-04 05:06:07')).toBe('2026-03-04T05:06')
    expect(toServer(fromServer({ name: 'a', begin: '2026-03-04 05:06:07', end: '2026-03-05 00:00:00' }), 1)).toMatchObject({ id: 1, begin: '2026-03-04 05:06:00' })
  })
})
