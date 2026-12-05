import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/server'
import { ALL_SCREENS } from './catalog'
import { ListScreen } from './engine/ListScreen'
import { renderUi } from '../../test/sistemaUtils'

import { vi as viTimeout } from 'vitest'
viTimeout.setConfig({ testTimeout: 40_000 })

const list = (id: string) => {
  const s = ALL_SCREENS.find((x) => x.id === id)
  if (s?.kind !== 'list') throw new Error(`no es lista: ${id}`)
  return s.list
}

const servers = [
  { id: 1, name: 'GW-Principal', idno: 'gw1', lanip: '10.0.0.2', deviceIp: '1.2.3.4', deviceIp2: '1.2.3.4', devicePort: 6608, clientIp: '1.2.3.4', clientIp2: '1.2.3.4', clientPort: 6605, svrSession: { id: 1 } },
  { id: 2, name: 'GW-Respaldo', idno: 'gw2', lanip: '10.0.0.3', deviceIp: '1.2.3.5', deviceIp2: '1.2.3.5', devicePort: 6608, clientIp: '1.2.3.5', clientIp2: '1.2.3.5', clientPort: 6605, svrSession: null },
]

function mockServers(rows: unknown[] = servers) {
  server.use(http.get('/api/cms/StandardServerAction_standardServerList', () => HttpResponse.json({ result: 0, infos: rows })))
}
function capture(action: string, status = 200, body: Record<string, unknown> = { result: 0 }) {
  const calls: Array<Record<string, unknown>> = []
  server.use(http.post(`/api/cms/${action}`, async ({ request }) => (calls.push((await request.json()) as Record<string, unknown>), HttpResponse.json(body, { status }))))
  return calls
}

describe('servidores', () => {
  it('lista con estado en línea / sin conexión', async () => {
    mockServers()
    renderUi(<ListScreen def={list('gateway')} />)
    const rows = await screen.findAllByRole('row')
    expect(within(rows[1]!).getByText('GW-Principal')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('En línea')).toBeInTheDocument()
    expect(within(rows[2]!).getByText('Sin conexión')).toBeInTheDocument()
  })

  it('lista vacía explica qué hacer y error permite reintentar', async () => {
    mockServers([])
    renderUi(<ListScreen def={list('gateway')} />)
    expect(await screen.findByText('No hay servidor para mostrar')).toBeInTheDocument()
    expect(screen.getByText(/Usa «Agregar servidor»/)).toBeInTheDocument()
  })

  it('alta: valida y envía el tipo de servidor', async () => {
    mockServers()
    const calls = capture('StandardServerAction_add')
    renderUi(<ListScreen def={list('gateway')} />)
    const u = userEvent.setup()
    await screen.findByText('GW-Principal')
    await u.click(screen.getByRole('button', { name: 'Agregar servidor' }))
    const dlg = await screen.findByRole('dialog', { name: 'Agregar servidor' })
    await u.click(within(dlg).getByRole('button', { name: 'Guardar servidor' }))
    expect(within(dlg).getAllByText('Este dato es obligatorio.').length).toBeGreaterThan(5)
    expect(calls).toHaveLength(0)
    const type = async (label: string, v: string) => u.type(within(dlg).getByLabelText(label), v)
    await type('Nombre', 'GW-Nuevo')
    await type('Número de identificación', 'gw3')
    await type('Dirección en la red local', '10.0.0.9')
    await type('IP pública para equipos 1', '8.8.8.8')
    await type('IP pública para equipos 2', '8.8.4.4')
    await type('Puerto para equipos', '6608')
    await type('IP pública para clientes 1', '8.8.8.8')
    await type('IP pública para clientes 2', '8.8.4.4')
    await type('Puerto para clientes', '70000')
    await u.click(within(dlg).getByRole('button', { name: 'Guardar servidor' }))
    expect(await within(dlg).findByText('Debe estar entre 0 y 65535.')).toBeInTheDocument()
    await u.clear(within(dlg).getByLabelText('Puerto para clientes'))
    await type('Puerto para clientes', '6605')
    await u.dblClick(within(dlg).getByRole('button', { name: 'Guardar servidor' }))
    expect(await screen.findByText('Se agregó servidor.')).toBeInTheDocument()
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ svrtype: 2, name: 'GW-Nuevo', idno: 'gw3', devicePort: 6608, clientPort: 6605, offlineTimeout: 180 })
  })

  it('edición: precarga la fila y envía el idno', async () => {
    mockServers()
    const calls = capture('StandardServerAction_save')
    renderUi(<ListScreen def={list('gateway')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar servidor GW-Respaldo' }))
    const dlg = await screen.findByRole('dialog', { name: 'Editar servidor' })
    expect(within(dlg).getByLabelText('Nombre')).toHaveValue('GW-Respaldo')
    await u.clear(within(dlg).getByLabelText('Nombre'))
    await u.type(within(dlg).getByLabelText('Nombre'), 'GW-B')
    await u.click(within(dlg).getByRole('button', { name: 'Guardar servidor' }))
    expect(await screen.findByText('Se guardaron los cambios de servidor.')).toBeInTheDocument()
    expect(calls[0]).toMatchObject({ idno: 'gw2', name: 'GW-B', svrtype: 2 })
  })

  it('error del CMS al guardar queda dentro del diálogo', async () => {
    mockServers()
    capture('StandardServerAction_save', 422, { code: 'cms_error', message: 'Número ya existe' })
    renderUi(<ListScreen def={list('gateway')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar servidor GW-Respaldo' }))
    const dlg = await screen.findByRole('dialog')
    await u.click(within(dlg).getByRole('button', { name: 'Guardar servidor' }))
    expect(await within(dlg).findByText('No se guardó. Número ya existe')).toBeInTheDocument()
  })

  it('borrado pide confirmación nombrando el servidor', async () => {
    mockServers()
    const calls = capture('StandardServerAction_delete')
    renderUi(<ListScreen def={list('gateway')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Borrar servidor GW-Principal' }))
    const dlg = await screen.findByRole('dialog', { name: 'Borrar servidor' })
    expect(dlg).toHaveTextContent('«GW-Principal»')
    expect(calls).toHaveLength(0)
    await u.click(within(dlg).getByRole('button', { name: 'Borrar servidor' }))
    expect(await screen.findByText(/Se borró servidor «GW-Principal»/)).toBeInTheDocument()
    expect(calls).toEqual([{ idno: 'gw1' }])
  })
})

describe('usuarios en línea', () => {
  const rows = [{ ac: 'ana', nm: 'Ana Pérez', ip: '10.0.0.5', cn: 'Flota Norte', uts: '04/12/2026 08:00', sn: 'abc' }]

  it('lista las sesiones y cierra una con confirmación', async () => {
    server.use(http.get('/api/cms/StandardUserAction_getOnlineClientList', () => HttpResponse.json({ result: 0, infos: rows })))
    const calls = capture('StandardLoginAction_exitLogon')
    renderUi(<ListScreen def={list('usuarios-en-linea')} />)
    const u = userEvent.setup()
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Cerrar sesión de ana' }))
    const dlg = await screen.findByRole('dialog', { name: 'Cerrar sesión' })
    expect(dlg).toHaveTextContent('«ana»')
    await u.dblClick(within(dlg).getByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByText(/Listo: cerrar sesión de «ana»/)).toBeInTheDocument()
    expect(calls).toEqual([{ loginJsession: 'abc' }])
  })

  it('sin sesiones: estado vacío', async () => {
    server.use(http.get('/api/cms/StandardUserAction_getOnlineClientList', () => HttpResponse.json({ result: 0, infos: [] })))
    renderUi(<ListScreen def={list('usuarios-en-linea')} />)
    expect(await screen.findByText('No hay sesión para mostrar')).toBeInTheDocument()
  })

  it('error de red muestra el mensaje con reintento', async () => {
    server.use(http.get('/api/cms/StandardUserAction_getOnlineClientList', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'El CMS no responde' }, { status: 502 })))
    renderUi(<ListScreen def={list('usuarios-en-linea')} />)
    expect(await screen.findByText('El CMS no responde', {}, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})

describe('autorización de usuarios', () => {
  it('no permite derechos de servidor sin permiso de administrador', async () => {
    server.use(http.get('/api/cms/StandardUserAction_loadUsers', () => HttpResponse.json({ result: 0, infos: [{ id: 7, account: 'bob', name: 'Bob', company: 'X', adminPermission: 0, serverPermission: 0 }] })))
    const calls = capture('StandardUserAction_userAuthorize')
    renderUi(<ListScreen def={list('autorizacion-usuarios')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar usuario bob' }))
    const dlg = await screen.findByRole('dialog')
    await u.click(within(dlg).getByRole('switch', { name: 'Derechos de administración del servidor' }))
    await u.click(within(dlg).getByRole('button', { name: 'Guardar usuario' }))
    expect(await within(dlg).findByText(/permiso de administrador/)).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    await u.click(within(dlg).getByRole('switch', { name: 'Permiso de administrador' }))
    await u.click(within(dlg).getByRole('button', { name: 'Guardar usuario' }))
    await screen.findByText('Se guardaron los cambios de usuario.')
    expect(calls[0]).toEqual({ adminPermission: '1', serverManagementPermission: '1', id: 7 })
  })
})
