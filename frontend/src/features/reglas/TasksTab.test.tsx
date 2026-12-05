import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { TasksTab } from './TasksTab'
import { cmsError, mockCms, mockRest, renderWithProviders } from './testkit'
import { fromServer, toServer } from './upgradeSchema'
import { formatDateTime, localInputToIso, localInputToStamp, toLocalInput } from '../../shared/lib/datetime'

const row = { id: 3, nm: 'Firmware 2.1', vsr: '2.1.0', vid: '' }
const empty = { result: 0, infos: [], pagination: { totalRecords: 0 } }

describe('Actualización automática', () => {
  it('estado vacío y error', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', empty)
    renderWithProviders(<TasksTab />)
    expect(await screen.findByText('Aún no hay tareas de actualización')).toBeInTheDocument()
  })

  it('error del servidor', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', cmsError, 400)
    renderWithProviders(<TasksTab />)
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
  })

  it('crea una tarea: exige versión, valida puertos y envía json= con fechas ISO; doble clic = una petición', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', empty)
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
    await user.dblClick(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(await screen.findByText('Tarea «Firmware 3» creada.')).toBeInTheDocument()
    expect(merge).toHaveLength(1)
    expect(merge[0]!.form).toHaveProperty('json')
    expect(merge[0]!.body).toMatchObject({ name: 'Firmware 3', soft: '3.0.0', tcpPort: '8080' })
    expect(String(merge[0]!.body!.begin)).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/)
  })

  it('edita sin mostrar la contraseña, la conserva y mantiene permitIds', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [row], pagination: { totalRecords: 1 } })
    mockCms('StandardUpgradeAction_findUpgrade', { result: 0, upgrade: { name: 'Firmware 2.1', soft: '2.1.0', begin: '2026-01-01T13:00:00.000Z', end: '2026-01-02T14:30:00.000Z', dPwd: 'vieja', permitIds: '4,5', tcpPort: 21 } })
    const merge = mockCms('StandardUpgradeAction_mergeUpgrade', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: 'Editar Firmware 2.1' }))
    expect(await screen.findByLabelText('Nombre de la tarea')).toHaveValue('Firmware 2.1')
    await user.click(screen.getByText('Más opciones'))
    expect(screen.getByLabelText('Contraseña de descarga')).toHaveValue('')
    expect(document.body.textContent).not.toContain('vieja')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Tarea «Firmware 2.1» actualizada.')).toBeInTheDocument()
    expect(merge[0]!.body).toMatchObject({ id: 3, dPwd: 'vieja', permitIds: '4,5', end: '2026-01-02T14:30:00.000Z' })
  })

  it('borra con confirmación; doble clic = una petición', async () => {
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

  it('asigna equipos: isPermit refleja el estado de la lista y confirma con la cantidad', async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', { result: 0, infos: [row], pagination: { totalRecords: 1 } })
    mockCms('StandardUpgradeAction_getPermitVehicles', { result: 0, infos: [{ id: 8, nm: 'ABC-123', vsr: '1.0' }, { id: 9, nm: 'XYZ-999', vsr: '1.1' }], pagination: { totalRecords: 2 } })
    const save = mockCms('StandardUpgradeAction_saveUpgradePermit', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(await screen.findByRole('button', { name: 'Asignar equipos a Firmware 2.1' }))
    const dialog = screen.getByRole('dialog')
    await user.click(await within(dialog).findByLabelText('ABC-123'))
    await user.click(within(dialog).getByRole('button', { name: 'Asignar 1 equipo' }))
    expect(within(dialog).getByText(/Se aplicará a 1 equipo/)).toBeInTheDocument()
    expect(save).toHaveLength(0)
    await user.dblClick(within(dialog).getByRole('button', { name: 'Sí, asignar' }))
    expect(await screen.findByText(/1 equipo asignados para «Firmware 2.1»/)).toBeInTheDocument()
    expect(save).toHaveLength(1)
    expect(save[0]!.url.searchParams.get('isPermit')).toBe('0')
    expect(save[0]!.body).toEqual({ permits: '8' })
  })
})

describe('Parámetros', () => {
  const task = { id: 7, taskName: 'Apagar luces', taskTypeStr: 'Inmediata', commandNumber: 1, vehicleNumber: 2 }
  const open = async () => {
    mockCms('StandardUpgradeAction_loadUpgrades', empty)
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(screen.getByRole('tab', { name: 'Parámetros' }))
    return user
  }

  it('lista, estado vacío y crea una tarea inmediata con la hora actual', async () => {
    mockRest('/paramTaskController/list', empty)
    const merge = mockRest('/paramTaskController/merge', { result: 0 })
    const user = await open()
    expect(await screen.findByText('Aún no hay tareas de parámetros')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Nueva tarea/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'Mi tarea')
    await user.dblClick(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(await screen.findByText(/Tarea creada: «Mi tarea»/)).toBeInTheDocument()
    expect(merge).toHaveLength(1)
    expect(merge[0]!.form).toMatchObject({ taskName: 'Mi tarea', taskType: '0' })
    expect(merge[0]!.form!.beginTime).toBe(merge[0]!.form!.endTime)
  })

  it('tarea programada: exige fin posterior al inicio', async () => {
    mockRest('/paramTaskController/list', empty)
    const user = await open()
    await user.click(await screen.findByRole('button', { name: /Nueva tarea/ }))
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'Programada')
    await user.selectOptions(screen.getByLabelText('Tipo de tarea'), 'Programada')
    await user.clear(screen.getByLabelText('Fin'))
    await user.type(screen.getByLabelText('Fin'), '2000-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('El fin debe ser posterior al inicio.')).toBeInTheDocument()
  })

  it('paginación en servidor: pide la página siguiente', async () => {
    const calls = mockRest('/paramTaskController/list', { result: 0, infos: [task], pagination: { totalRecords: 45 } })
    const user = await open()
    await screen.findByText('Apagar luces')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await screen.findByText(/Página 2 de 3/)
    expect(calls.at(-1)!.form).toMatchObject({ page: '2', rp: '20' })
  })

  it('autoriza equipos con confirmación y cantidad; permit = estado de la lista', async () => {
    mockRest('/paramTaskController/list', { result: 0, infos: [task], pagination: { totalRecords: 1 } })
    mockRest('/paramTaskController/loadPermit', { result: 0, infos: [{ sortId: 11, vehicleIdno: 'ABC-123', companyName: 'Uno' }, { sortId: 12, vehicleIdno: 'XYZ-999' }], pagination: { totalRecords: 2 } })
    const permit = mockRest('/paramTaskController/permit', { result: 0 })
    const user = await open()
    await user.click(await screen.findByRole('button', { name: 'Elegir equipos de Apagar luces' }))
    const dialog = screen.getByRole('dialog')
    await user.click(await within(dialog).findByLabelText('ABC-123'))
    await user.click(within(dialog).getByRole('button', { name: 'Autorizar 1 equipo' }))
    expect(within(dialog).getByText(/Se aplicará a 1 equipo/)).toBeInTheDocument()
    await user.dblClick(within(dialog).getByRole('button', { name: 'Sí, autorizar' }))
    expect(await screen.findByText(/1 equipo autorizados para «Apagar luces»/)).toBeInTheDocument()
    expect(permit).toHaveLength(1)
    expect(permit[0]!.form).toMatchObject({ type: '1', vehiIds: '11', taskId: '7', permit: '0' })
  })

  it('«todos» confirma con el total y envía *', async () => {
    mockRest('/paramTaskController/list', { result: 0, infos: [task], pagination: { totalRecords: 1 } })
    mockRest('/paramTaskController/loadPermit', { result: 0, infos: [{ sortId: 11, vehicleIdno: 'ABC-123' }], pagination: { totalRecords: 912 } })
    const permit = mockRest('/paramTaskController/permit', { result: 0 })
    const user = await open()
    await user.click(await screen.findByRole('button', { name: 'Elegir equipos de Apagar luces' }))
    const dialog = screen.getByRole('dialog')
    await user.click(await within(dialog).findByRole('button', { name: 'Autorizar todos (912)' }))
    expect(within(dialog).getByText(/Se aplicará a 912 equipos/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Sí, autorizar todos' }))
    await screen.findByText(/912 equipos autorizados/)
    expect(permit[0]!.form).toMatchObject({ vehiIds: '*' })
  })

  it('borra una tarea con confirmación', async () => {
    mockRest('/paramTaskController/list', { result: 0, infos: [task], pagination: { totalRecords: 1 } })
    const del = mockRest('/paramTaskController/delete', { result: 0 })
    const user = await open()
    await user.click(await screen.findByRole('button', { name: 'Borrar Apagar luces' }))
    await user.dblClick(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar tarea' }))
    await screen.findByText('Tarea «Apagar luces» borrada.')
    expect(del).toHaveLength(1)
    expect(del[0]!.form).toEqual({ id: '7' })
  })

  it('comandos: lista y error', async () => {
    mockRest('/paramTaskController/list', empty)
    mockRest('/paramCommandController/list', cmsError, 400)
    const user = await open()
    await user.click(screen.getByRole('tab', { name: 'Comandos' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
  })

  it('informe: valida el rango máximo de un mes y consulta con pageType', async () => {
    mockRest('/paramTaskController/list', empty)
    const rep = mockRest('/paramTaskReportController/list', { result: 0, infos: [{ taskName: 'T1', vehicleSuccess: 3 }], pagination: { totalRecords: 1 } })
    const user = await open()
    await user.click(screen.getByRole('tab', { name: 'Informe' }))
    await user.clear(screen.getByLabelText('Desde'))
    await user.type(screen.getByLabelText('Desde'), '2026-01-01T00:00')
    await user.clear(screen.getByLabelText('Hasta'))
    await user.type(screen.getByLabelText('Hasta'), '2026-03-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(screen.getByText('El rango máximo es de un mes.')).toBeInTheDocument()
    expect(rep).toHaveLength(0)
    await user.clear(screen.getByLabelText('Hasta'))
    await user.type(screen.getByLabelText('Hasta'), '2026-01-10T00:00')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('T1')).toBeInTheDocument()
    expect(rep[0]!.form).toMatchObject({ pageType: '0', vehicle: '*', name: '*' })
  })
})

describe('Actualización remota y mantenimiento', () => {
  const openTab = async (name: string) => {
    mockCms('StandardUpgradeAction_loadUpgrades', empty)
    const user = userEvent.setup()
    renderWithProviders(<TasksTab />)
    await user.click(screen.getByRole('tab', { name }))
    return user
  }

  it('remota: crea con validación de versión y puertos, y envía campos de formulario', async () => {
    mockRest('/remoteUpgradeTaskController/list', empty)
    const merge = mockRest('/remoteUpgradeTaskController/merge', { result: 0 })
    const user = await openTab('Actualización remota')
    await user.click(await screen.findByRole('button', { name: /Nueva tarea/ }))
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'OTA 1')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Versión de destino'), '5.0')
    await user.click(screen.getByText('Más opciones'))
    await user.type(screen.getByLabelText('Puerto UDP'), '99999')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(screen.getByText('Debe ser como máximo 65535.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Puerto UDP'))
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    expect(await screen.findByText(/Tarea creada: «OTA 1»/)).toBeInTheDocument()
    expect(merge[0]!.form).toMatchObject({ updateName: 'OTA 1', updateTargetSoftVersion: '5.0', updateType: '0', taskType: '0' })
  })

  it('remota: autoriza equipos por /remoteUpgradeTaskController', async () => {
    mockRest('/remoteUpgradeTaskController/list', { result: 0, infos: [{ id: 2, updateName: 'OTA 1', vehicleNum: 0 }], pagination: { totalRecords: 1 } })
    mockRest('/remoteUpgradeTaskController/loadPermit', { result: 0, infos: [{ sortId: 21, vehicleIdno: 'ABC-123' }], pagination: { totalRecords: 1 } })
    const permit = mockRest('/remoteUpgradeTaskController/permit', { result: 0 })
    const user = await openTab('Actualización remota')
    await user.click(await screen.findByRole('button', { name: 'Elegir equipos de OTA 1' }))
    const dialog = screen.getByRole('dialog')
    await user.click(await within(dialog).findByLabelText('ABC-123'))
    await user.click(within(dialog).getByRole('button', { name: 'Autorizar 1 equipo' }))
    await user.click(within(dialog).getByRole('button', { name: 'Sí, autorizar' }))
    await screen.findByText(/1 equipo autorizados/)
    expect(permit[0]!.form).toMatchObject({ vehiIds: '21', taskId: '2', permit: '0' })
  })

  it('remota: informe por vehículo con pageType 1', async () => {
    mockRest('/remoteUpgradeTaskController/list', empty)
    const rep = mockRest('/remoteUpgradeLogController/list', { result: 0, infos: [{ vehiIdno: 'ABC-123', statusStr: 'Éxito' }], pagination: { totalRecords: 1 } })
    const user = await openTab('Actualización remota')
    await user.click(screen.getByRole('tab', { name: 'Informe' }))
    await user.selectOptions(screen.getByLabelText('Vista'), 'Por vehículo')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    expect(await screen.findByText('Éxito')).toBeInTheDocument()
    expect(rep[0]!.form).toMatchObject({ pageType: '1', upgrade: '*' })
  })

  it('mantenimiento: alta por /maintenance/save con json=, edición por /maintenance/update', async () => {
    mockRest('/maintenance/list', { result: 0, infos: [{ id: 4, maintenanceName: 'Cambio', type: 2 }], pagination: { totalRecords: 1 } })
    const save = mockRest('/maintenance/save', { result: 0 })
    const update = mockRest('/maintenance/update', { result: 0 })
    const user = await openTab('Mantenimiento')
    await user.click(await screen.findByRole('button', { name: /Nueva tarea/ }))
    await user.type(screen.getByLabelText('Nombre de la tarea'), 'Nueva OM')
    await user.click(screen.getByRole('button', { name: 'Guardar tarea' }))
    await screen.findByText(/Tarea creada: «Nueva OM»/)
    expect(save[0]!.form).toHaveProperty('json')
    expect(save[0]!.body).toMatchObject({ maintenanceName: 'Nueva OM', type: '1' })
    await user.click(await screen.findByRole('button', { name: 'Editar Cambio' }))
    expect(screen.getByLabelText('Tipo de tarea')).toHaveValue('2')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText(/Tarea actualizada: «Cambio»/)
    expect(update[0]!.body).toMatchObject({ id: '4', maintenanceName: 'Cambio', type: '2' })
  })

  it('mantenimiento: el registro lista ejecuciones', async () => {
    mockRest('/maintenance/list', empty)
    mockRest('/maintenance/listLog', { result: 0, infos: [{ vehicleNo: 'ABC-123', maintenanceName: 'Cambio', taskStatus: 'OK' }], pagination: { totalRecords: 1 } })
    const user = await openTab('Mantenimiento')
    await user.click(screen.getByRole('tab', { name: 'Registro' }))
    expect(await screen.findByText('ABC-123')).toBeInTheDocument()
  })
})

describe('upgradeSchema y fechas', () => {
  it('convierte entre ISO del CMS y hora local sin perder el instante', () => {
    const iso = '2026-03-04T05:06:00.000Z'
    expect(localInputToIso(toLocalInput(iso))).toBe(iso)
    expect(toLocalInput('2026-03-04 05:06:07')).toBe('2026-03-04T05:06')
    expect(localInputToStamp('2026-03-04T05:06')).toBe('2026-03-04 05:06:00')
    expect(formatDateTime('2026-03-04 05:06:07')).toBe('04/03/2026 05:06')
    expect(formatDateTime('')).toBe('—')
    const v = fromServer('normal', { name: 'a', begin: iso, end: iso })
    expect(toServer('normal', v, 1).begin).toBe(iso)
  })
})
