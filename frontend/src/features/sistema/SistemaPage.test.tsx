import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { featureFor } from '../../app/featureRegistry'
import { server } from '../../test/server'
import { mockMe, renderApp } from '../../test/utils'
import { ALL_SCREENS, GROUPS } from './catalog'
import SistemaPage from './SistemaPage'
import { filterScreens } from './search'
import { renderUi } from '../../test/sistemaUtils'

import { vi as viTimeout } from 'vitest'
viTimeout.setConfig({ testTimeout: 40_000 })

const page = (route = '/s/sistema/server') =>
  renderUi(
    <Routes>
      <Route path="/s/sistema/server" element={<SistemaPage />} />
    </Routes>,
    route,
  )

const menu = () => within(screen.getByRole('navigation', { name: 'Ajustes del sistema' }))

describe('portada de Sistema', () => {
  it('se registra para la sección y para la raíz «server»', () => {
    expect(featureFor('section:sistema')).toBeDefined()
    expect(featureFor('server')).toBeDefined()
  })

  it('el menú lateral lista todos los grupos y cada pantalla del catálogo', () => {
    page()
    for (const g of GROUPS) expect(menu().getByRole('heading', { name: g.title })).toBeInTheDocument()
    expect(menu().getAllByRole('button', { name: /./ }).length).toBe(ALL_SCREENS.length)
  })

  it('el buscador encuentra por título, palabra clave y nombre de un ajuste interno', async () => {
    page()
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Buscar un ajuste'), 'contraseña')
    expect(menu().getByRole('button', { name: /Parámetros generales/ })).toBeInTheDocument()
    await u.clear(screen.getByLabelText('Buscar un ajuste'))
    await u.type(screen.getByLabelText('Buscar un ajuste'), 'cors')
    expect(menu().getByRole('button', { name: /Seguridad del sistema/ })).toBeInTheDocument()
    await u.clear(screen.getByLabelText('Buscar un ajuste'))
    await u.type(screen.getByLabelText('Buscar un ajuste'), 'zzzzqq')
    expect(screen.getByText(/Ningún ajuste coincide/)).toBeInTheDocument()
    expect(filterScreens(ALL_SCREENS, 'MAPA google').length).toBeGreaterThan(0)
  })

  it('abrir un ajuste guarda la selección en la URL (móvil: lista → detalle y botón de volver)', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, whiteEnable: '1', whiteList: '1.1.1.1' })))
    page()
    const u = userEvent.setup()
    await u.click(menu().getByRole('button', { name: /Lista blanca de IP/ }))
    expect(screen.getByTestId('loc')).toHaveTextContent('?p=lista-blanca-ip')
    expect(await screen.findByLabelText('Direcciones permitidas (una por línea)')).toHaveValue('1.1.1.1')
    await u.click(screen.getByRole('button', { name: 'Todos los ajustes' }))
    expect(screen.getByTestId('loc')).not.toHaveTextContent('?p=')
  })

  it('pantallas REST (antes bloqueadas) cargan por la pasarela /api/rest', async () => {
    server.use(http.post('/api/rest/map_marker_region/list', () => HttpResponse.json({ result: 0, data: { records: [{ id: 1, name: 'Zona norte', areaName: 'Norte', parentName: '', updateTime: '2026-12-01' }] } })))
    page('/s/sistema/server?p=regiones')
    expect(await screen.findByText('Zona norte')).toBeInTheDocument()
  })

  it('con cambios sin guardar pide confirmar antes de cambiar de ajuste', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, whiteEnable: '0', whiteList: '' })))
    page('/s/sistema/server?p=lista-blanca-ip')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('switch', { name: 'Activar la lista blanca' }))
    await u.click(menu().getByRole('button', { name: /Mapas habilitados/ }))
    expect(await screen.findByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeInTheDocument()
    expect(screen.getByTestId('loc')).toHaveTextContent('?p=lista-blanca-ip')
    await u.click(screen.getByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByRole('switch', { name: 'Activar la lista blanca' })).toHaveAttribute('aria-checked', 'true')
    await u.click(menu().getByRole('button', { name: /Mapas habilitados/ }))
    await u.click(screen.getByRole('button', { name: 'Descartar y salir' }))
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('?p=mapas-habilitados'))
  })

  it('guardar la lista blanca pide confirmación y envía 1/0', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, whiteEnable: '0', whiteList: '' })))
    const calls: unknown[] = []
    server.use(http.post('/api/cms/StandardServerAction_saveWhiteConfig', async ({ request }) => (calls.push(await request.json()), HttpResponse.json({ result: 0 }))))
    page('/s/sistema/server?p=lista-blanca-ip')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('switch', { name: 'Activar la lista blanca' }))
    await u.type(screen.getByLabelText('Direcciones permitidas (una por línea)'), '10.0.0.1')
    await u.click(screen.getByRole('button', { name: 'Guardar control de acceso por ip' }))
    const dlg = await screen.findByRole('dialog')
    expect(calls).toHaveLength(0)
    await u.click(within(dlg).getByRole('button', { name: 'Sí, guardar' }))
    await screen.findByText(/Se guardó «Control de acceso por IP»/)
    expect(calls).toEqual([{ enable: '1', ipList: '10.0.0.1' }])
  })
})

describe('integración con el shell', () => {
  it('/s/sistema muestra la portada y la función «server» también', async () => {
    mockMe({})
    server.use(http.get('/api/cms/StandardServerAction_allserver', () => HttpResponse.json({ result: 0, loginServerStatus: true, serverGatewayCount: 2, serverGatewayOnline: 1, serverUserCount: 1, serverUserOnline: 1, serverMediaCount: 1, serverMediaOnline: 1, serverDataCount: 1, serverDataOnline: 1, enableStorage: false })))
    renderApp('/s/sistema/server?p=resumen')
    expect(await screen.findByRole('heading', { name: 'Sistema', level: 1 })).toBeInTheDocument()
    expect(await screen.findByText('1 en línea de 2')).toBeInTheDocument()
    expect(screen.queryByText('Almacenamiento', { selector: 'span' })).not.toBeInTheDocument()
  })
})

describe('mantenimiento y utilidades', () => {
  it('actualización de la base de datos: solo lectura, acciones deshabilitadas', async () => {
    server.use(http.get('/api/cms/StandardServerAction_getCreatIndexStatus', () => HttpResponse.json({ result: 0, status: { index: 1, move: 0, adas: 0, def: 0 } })))
    page('/s/sistema/server?p=mantenimiento-bd')
    expect(await screen.findByText('En ejecución en el servidor')).toBeInTheDocument()
    expect(screen.getAllByText('Sin tarea en ejecución')).toHaveLength(3)
    for (const b of screen.getAllByRole('button', { name: /Ejecutar: .* \(deshabilitado\)/ })) expect(b).toBeDisabled()
  })

  it('IP en un clic: detecta, muestra antes/después y exige confirmación', async () => {
    server.use(
      http.get('/api/cms/StandardServerAction_loginGet', () => HttpResponse.json({ result: 0, lanAddress: '10.0.0.1', deviceIp: '9.9.9.9', clientIp: '9.9.9.9' })),
      http.get('/api/cms/StandardServerAction_obtainIp', () => HttpResponse.json({ result: 0, v4IP: '5.5.5.5', myIPLocal: ['10.0.0.7'] })),
    )
    const calls: unknown[] = []
    server.use(http.post('/api/cms/StandardServerAction_SaveIP', async ({ request }) => (calls.push(await request.json()), HttpResponse.json({ result: 0 }))))
    page('/s/sistema/server?p=ip-un-clic')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Detectar la IP de este servidor' }))
    expect((await screen.findAllByText('5.5.5.5')).length).toBeGreaterThan(0)
    await u.click(screen.getByRole('button', { name: 'Usar esta IP como dirección de inicio de sesión' }))
    expect(calls).toHaveLength(0)
    await u.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sí, reemplazar' }))
    await screen.findByText(/Se actualizaron las direcciones/)
    expect(calls).toEqual([{ lanip: '10.0.0.7', deviceIp: '5.5.5.5', deviceIp2: '5.5.5.5', clientIp: '5.5.5.5', clientIp2: '5.5.5.5', clientIp3: '5.5.5.5' }])
  })

  it('registros: valida el rango y consulta con las fechas elegidas', async () => {
    const seen: URLSearchParams[] = []
    server.use(http.get('/api/cms/StandardUserLogAction_query', ({ request }) => (seen.push(new URL(request.url).searchParams), HttpResponse.json({ result: 0, infos: [{ logtime: '2026-12-04 08:00:00', account: 'admin', name: 'Admin', content: 'Editó un vehículo' }] }))))
    page('/s/sistema/server?p=registros')
    expect(await screen.findByText('Editó un vehículo')).toBeInTheDocument()
    expect(seen[0]?.get('begintime')).toMatch(/ 00:00:00$/)
    const u = userEvent.setup()
    const from = screen.getByLabelText('Desde')
    await u.clear(from)
    await u.type(from, '2020-01-01')
    expect(await screen.findByText(/como máximo 31 días/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Buscar registros' })).toBeDisabled()
  })
})
