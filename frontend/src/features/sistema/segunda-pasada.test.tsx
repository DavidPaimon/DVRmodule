import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { server } from '../../test/server'
import { renderUi } from '../../test/sistemaUtils'
import { ALL_SCREENS } from './catalog'
import { APP_LABELS } from './catalog/appLabels'
import { APP_PARAMS } from './catalog/appParams.generated'
import { ListScreen } from './engine/ListScreen'
import { SettingsPage } from './engine/SettingsPage'
import SistemaPage from './SistemaPage'

vi.setConfig({ testTimeout: 40_000 })

const settings = (id: string) => {
  const s = ALL_SCREENS.find((x) => x.id === id)
  if (s?.kind !== 'settings') throw new Error(id)
  return s
}
const list = (id: string) => {
  const s = ALL_SCREENS.find((x) => x.id === id)
  if (s?.kind !== 'list') throw new Error(id)
  return s.list
}
const capture = (url: string, method: 'post' | 'get' = 'post', body: Record<string, unknown> = { result: 0 }) => {
  const calls: unknown[] = []
  server.use(http[method](url, async ({ request }) => (calls.push(method === 'post' ? await request.json() : new URL(request.url).search), HttpResponse.json(body))))
  return calls
}
const pushHours = () => http.get('/api/rest/808gps/SafeReportPushController_getSafeReportPushConfig.action', () => HttpResponse.json({ result: 0, responseMap: { day: '08', week: '09', month: '10' } }))
const captureUrl = (url: string) => {
  const calls: string[] = []
  server.use(http.post(url, ({ request }) => (calls.push(new URL(request.url).search), HttpResponse.json({ result: 0 }))))
  return calls
}
const page = (p: string) =>
  renderUi(
    <Routes>
      <Route path="/s/sistema/server" element={<SistemaPage />} />
    </Routes>,
    `/s/sistema/server?p=${p}`,
  )

describe('etiquetas de C1–C3', () => {
  it('las 107 tienen etiqueta en español propia y ninguna queda en inglés crudo', () => {
    const keys = Object.values(APP_PARAMS).flatMap((a) => a.map((p) => p.k[0] as string))
    expect(keys).toHaveLength(107)
    const english = /\b(the|of|whether|enable|generate|alarm|time|range|check|filter|disable)\b/i
    for (const k of keys) {
      expect(APP_LABELS[k], `falta etiqueta de ${k}`).toBeTruthy()
      expect(APP_LABELS[k], `etiqueta en inglés: ${k}`).not.toMatch(english)
    }
    for (const id of ['red-dispositivos', 'reglas-base', 'informes-estadisticos']) {
      for (const f of settings(id).sections.flatMap((s) => s.fields)) expect(f.label).not.toMatch(english)
    }
  })
})

describe('guardados compuestos con secretos', () => {
  const raw = { result: 0, emailHost: 'smtp.x', emailPort: '465', emailAddress: 'a@x.com;b@x.com', emailPassword: 'PW-UNO;PW-DOS', alyCallAccessKeyId: 'AK-SECRETO', alyCallAccessKeySecret: 'AKS-SECRETO', wechatConfig: { appSecret: 'x', AppSecret: 'WX-SECRETO' } }

  it('lee el valor vigente justo antes de guardar, lo fusiona en memoria y nunca lo pinta', async () => {
    let reads = 0
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => (reads++, HttpResponse.json(raw))), pushHours())
    const calls = capture('/api/cms/StandardServerAction_saveWebChatConfig')
    renderUi(<SettingsPage screen={settings('comunicaciones')} />)
    const u = userEvent.setup()
    const host = await screen.findByLabelText('Servidor SMTP')
    await u.clear(host)
    await u.type(host, 'smtp.nuevo')
    expect(reads).toBe(1)
    await u.click(screen.getByRole('button', { name: /^Guardar correo/i }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(reads).toBe(2)
    const body = calls[0] as Record<string, unknown>
    expect(body.alyCallAccessKeyId).toBe('AK-SECRETO')
    expect(body).toMatchObject({ dayReport: '08', weekReport: '09', monthReport: '10' })
    expect(body.emailSubscriptionsPushData).toMatchObject({ emailHost: 'smtp.nuevo', emailAddress: 'a@x.com;b@x.com', emailPassword: 'PW-UNO;PW-DOS' })
    expect(document.body.innerHTML).not.toMatch(/PW-UNO|PW-DOS|AK-SECRETO|AKS-SECRETO|WX-SECRETO/)
    expect(screen.queryByDisplayValue(/PW-|SECRETO/)).toBeNull()
  })

  it('un buzón quitado no arrastra la contraseña de otro y uno nuevo exige su código', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json(raw)), pushHours())
    const calls = capture('/api/cms/StandardServerAction_saveWebChatConfig')
    renderUi(<SettingsPage screen={settings('comunicaciones')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Quitar buzón 1' }))
    await u.click(screen.getByRole('button', { name: 'Agregar buzón' }))
    await u.type(screen.getByLabelText('Buzón 2'), 'c@x.com')
    await u.click(screen.getByRole('button', { name: /^Guardar correo/i }))
    expect(await screen.findByText(/Escribe código de autorización de «c@x.com»/i)).toBeInTheDocument()
    await u.type(screen.getByLabelText('Código de autorización 2'), 'PW-TRES')
    await u.click(screen.getByRole('button', { name: /^Guardar correo/i }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect((calls[0] as { emailSubscriptionsPushData: Record<string, string> }).emailSubscriptionsPushData).toMatchObject({ emailAddress: 'b@x.com;c@x.com', emailPassword: 'PW-DOS;PW-TRES' })
  })

  it('prueba de correo: pide confirmación y envía los buzones guardados por la pasarela REST', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json(raw)), pushHours())
    const calls = capture('/api/rest/test-mailboxAndSMS/mailbox', 'post', { result: 0, message: 'Enviado' })
    renderUi(<SettingsPage screen={settings('comunicaciones')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Enviar correo de prueba' }))
    const dlg = await screen.findByRole('dialog')
    expect(calls).toHaveLength(0)
    await u.type(within(dlg).getByLabelText('Correo que recibirá la prueba'), 'dueno@x.com')
    await u.click(within(dlg).getByRole('button', { name: 'Sí, enviar prueba' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect((calls[0] as Array<Record<string, string>>)[0]).toMatchObject({ emailAddress: 'a@x.com', emailPassword: 'PW-UNO', mailbox: 'dueno@x.com' })
    expect(document.body.innerHTML).not.toContain('PW-UNO')
  })

  it('prueba de SMS por GET con el número y confirmación', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, smsProvider: '0' })))
    const calls = capture('/api/rest/test-mailboxAndSMS/sms', 'get')
    renderUi(<SettingsPage screen={settings('sms')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Enviar SMS de prueba' }))
    const dlg = await screen.findByRole('dialog')
    await u.type(within(dlg).getByLabelText('Número de celular que recibirá la prueba'), '3001112233')
    await u.click(within(dlg).getByRole('button', { name: 'Sí, enviar prueba' }))
    await waitFor(() => expect(calls).toEqual(['?phone=3001112233']))
  })

  it('mapas: guarda la máscara y los objetos anidados como espera el CMS', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, shield: { maps: 1 }, mapCenter: { dataValue: '4.6, -74.1' }, mapZoom: { dataValue: '6' }, roadInfoUid: 'U' })))
    const calls = capture('/api/cms/StandardServerAction_saveMapConfig')
    renderUi(<SettingsPage screen={settings('mapas-habilitados')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByLabelText('Bing'))
    await u.click(screen.getByRole('button', { name: /^Guardar proveedores/i }))
    await u.click(await screen.findByRole('button', { name: 'Sí, guardar' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({ map: 5, mapCenterData: { mapCenter: '4.6, -74.1', mapZoom: '6' }, roadInfoData: { roadInfoUid: 'U' } })
  })
})

describe('imagen del reproductor', () => {
  it('rechaza tipo y tamaño no permitidos sin llamar al servidor', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0 })))
    const uploads = capture('/api/cms/WebuploaderAction_uploadImgV1Ex')
    renderUi(<SettingsPage screen={settings('generales')} />)
    const input = await screen.findByLabelText('Elegir archivo para Imagen de fondo del reproductor')
    fireEvent.change(input, { target: { files: [new File(['x'], 'virus.exe')] } })
    expect(await screen.findByText(/Formato no permitido/)).toBeInTheDocument()
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(3 * 1024 * 1024)], 'grande.png')] } })
    expect(await screen.findByText(/el máximo es 2 MB/)).toBeInTheDocument()
    expect(uploads).toHaveLength(0)
  })
})

describe('selectores y presets', () => {
  it('servidor de descarga: la estación se elige por nombre', async () => {
    server.use(
      http.get('/api/cms/StandardServerAction_standardServerList', () => HttpResponse.json({ result: 0, infos: [] })),
      http.get('/api/cms/StandardServerAction_allStation', () => HttpResponse.json({ result: 0, stations: [{ id: 9, name: 'Patio central' }] })),
    )
    renderUi(<ListScreen def={list('descarga')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Agregar servidor' }))
    const sel = await screen.findByLabelText('Estación de descarga')
    expect(within(sel).getByRole('option', { name: 'Patio central' })).toHaveValue('9')
  })

  it('tipos de seguridad activa: la selección por protocolo marca las alarmas de ese protocolo', async () => {
    server.use(http.get('/api/cms/StandardServerAction_reportConfig', () => HttpResponse.json({ result: 0, otherSetting: { protocol: '600' } })))
    renderUi(<SettingsPage screen={settings('tipos-seguridad-activa')} />)
    const u = userEvent.setup()
    await screen.findByText(/1 de 236 activadas/)
    await u.click(screen.getByRole('button', { name: 'Marcar las alarmas de este protocolo' }))
    const n = Number(/(\d+) de 236/.exec(screen.getByText(/de 236 activadas/).textContent ?? '')?.[1])
    expect(n).toBeGreaterThan(50)
  })

  it('alarmas de plataforma editables: el envío de alarmas incluye velocidad y video, no solo seguridad activa', async () => {
    server.use(http.get('/api/cms/StandardServerAction_loadAlarmPushConfig', () => HttpResponse.json({ result: 0, info: { armString: '11,4,99999' } })))
    const calls = capture('/api/cms/StandardServerAction_alarmPushConfig')
    renderUi(<SettingsPage screen={settings('envio-alarmas')} />)
    const u = userEvent.setup()
    expect(await screen.findByLabelText('Alarma de pérdida de video')).toBeChecked()
    await u.click(screen.getByLabelText('Alarma de pérdida de video'))
    await u.click(screen.getByRole('button', { name: /^Guardar alarmas incluidas/i }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect((calls[0] as { armString: string }).armString.split(',')).toEqual(expect.arrayContaining(['11', '99999']))
    expect((calls[0] as { armString: string }).armString.split(',')).not.toContain('4')
    expect(calls[0]).toMatchObject({ accountID: 0 })
  })
})

describe('parámetros en la URL y alarmas «todas»', () => {
  it('servidores: el alta lleva ?svrtype= y la edición ?idno= como en el CMS', async () => {
    server.use(http.get('/api/cms/StandardServerAction_standardServerList', () => HttpResponse.json({ result: 0, infos: [{ id: 2, name: 'GW', idno: 'gw2', lanip: '10.0.0.3', deviceIp: '1.1.1.1', deviceIp2: '1.1.1.1', devicePort: 1, clientIp: '1.1.1.1', clientIp2: '1.1.1.1', clientPort: 2 }] })))
    const urls = captureUrl('/api/cms/StandardServerAction_save')
    renderUi(<ListScreen def={list('gateway')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar servidor GW' }))
    await u.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Guardar servidor' }))
    await waitFor(() => expect(urls).toEqual(['?idno=gw2']))
  })

  it('con «todas» (-1) desmarcar una expande a la lista completa antes de quitarla', async () => {
    server.use(http.get('/api/cms/StandardServerAction_loadAlarmPushConfig', () => HttpResponse.json({ result: 0, info: { armString: '-1' } })))
    const calls = capture('/api/cms/StandardServerAction_alarmPushConfig')
    renderUi(<SettingsPage screen={settings('envio-alarmas')} />)
    const u = userEvent.setup()
    const box = await screen.findByLabelText('Alarma de pérdida de video')
    expect(box).toBeChecked()
    const total = Number(/(\d+) de (\d+) activadas/.exec(screen.getByText(/de \d+ activadas/).textContent ?? '')?.[2])
    await u.click(box)
    await u.click(screen.getByRole('button', { name: /^Guardar alarmas incluidas/i }))
    await waitFor(() => expect(calls).toHaveLength(1))
    const ids = (calls[0] as { armString: string }).armString.split(',')
    expect(ids).toHaveLength(total - 1)
    expect(ids).not.toContain('4')
    expect(ids).not.toContain('-1')
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('pantallas REST y servidores', () => {
  it('configuración personalizada: lista por REST, edita con POST y borra por ruta', async () => {
    server.use(http.get('/api/rest/server/queryConfigPage', () => HttpResponse.json({ result: 0, data: { records: [{ id: 5, name: 'Debug', configCode: 'DBG', configValue: '1' }] } })))
    const saves = capture('/api/rest/server/mergeConfig')
    const dels = capture('/api/rest/server/delConfig/5', 'get')
    renderUi(<ListScreen def={list('config-personalizada')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Editar configuración Debug' }))
    const dlg = await screen.findByRole('dialog')
    await u.selectOptions(within(dlg).getByLabelText('Valor'), '0')
    await u.click(within(dlg).getByRole('button', { name: 'Guardar configuración' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0]).toMatchObject({ id: 5, configCode: 'DBG', configValue: '0' })
    await u.click(await screen.findByRole('button', { name: 'Borrar configuración Debug' }))
    await u.click(within(await screen.findByRole('dialog', { name: 'Borrar configuración' })).getByRole('button', { name: 'Borrar configuración' }))
    await waitFor(() => expect(dels).toHaveLength(1))
  })

  it('diccionario: ítems por categoría con «habilitado» invertido (marcado = 0)', async () => {
    server.use(
      http.get('/api/rest/server/queryPage', () => HttpResponse.json({ result: 0, data: { records: [{ id: 3, dataType: 'COLORES' }] } })),
      http.get('/api/rest/server/queryParamsList', () => HttpResponse.json({ result: 0, data: [{ id: 8, dataCode: 'R', dataValue: 'rojo', status: 1 }] })),
    )
    const saves = capture('/api/rest/server/updateDataCode')
    renderUi(<ListScreen def={list('parametros-servidor')} />)
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: 'Ver ítems de COLORES' }))
    await u.click(await screen.findByRole('button', { name: 'Editar ítem R' }))
    const dlg = (await screen.findAllByRole('dialog')).at(-1)!
    const sw = within(dlg).getByRole('switch', { name: 'Habilitado' })
    expect(sw).toHaveAttribute('aria-checked', 'false')
    await u.click(sw)
    await u.click(within(dlg).getByRole('button', { name: 'Guardar ítem' }))
    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0]).toMatchObject({ id: 8, status: '0', parentId: '3', dataType: 'COLORES' })
  })

  it('recursos del servidor: elige servidor y muestra CPU y memoria', async () => {
    server.use(
      http.get('/api/cms/StandardServerAction_standardServerList', ({ request }) => HttpResponse.json({ result: 0, infos: new URL(request.url).searchParams.get('svrtype') === '2' ? [{ id: 4, idno: 'gw1', name: 'GW' }] : [] })),
      http.get('/api/cms/StandardServerAction_loadServerResourceUsage', ({ request }) => HttpResponse.json({ result: 0, server: new URL(request.url).searchParams.get('serverId') === '4' ? { svrCpuRate: 12.5, sysCpuProcessors: 8 } : null })),
    )
    page('recursos')
    const u = userEvent.setup()
    await u.selectOptions(await screen.findByLabelText('Servidor'), '4')
    expect(await screen.findByText('12.50 %')).toBeInTheDocument()
  })

  it('configuración de almacenamiento: guarda con getUrl 40, discos y rangos validados', async () => {
    server.use(
      http.get('/api/cms/StandardServerAction_standardServerList', ({ request }) => HttpResponse.json({ result: 0, infos: new URL(request.url).searchParams.get('svrtype') === '5' ? [{ id: 1, idno: 'sto1', name: 'STO' }] : [] })),
      http.get('/api/cms/StandardServerAction_serverStorageConfigInfo', () => HttpResponse.json({ result: 0, AUTODELFLAG: 1, RETAINSIZE: 100, DISKWARNSIZE: 50, DAYNORMAL: 30, DAYALARM: 200, DOWNTASK: 2, SPLITTIME: 30, DISKWARNFLAG: 1, DISKLIST: [{ DISK: 'D:', ENABLE: 1, allRoom: 1000, residual: 500 }, { DISK: 'E:', ENABLE: 0 }] })),
    )
    const calls: unknown[] = []
    const urls: string[] = []
    server.use(http.post('/api/cms/StandardServerAction_serverStorageConfigInfo', async ({ request }) => (urls.push(new URL(request.url).search), calls.push(await request.json()), HttpResponse.json({ result: 0 }))))
    page('config-almacenamiento')
    const u = userEvent.setup()
    await u.selectOptions(await screen.findByLabelText('Servidor'), 'sto1')
    const days = await screen.findByLabelText('Conservar video de alarma (días)')
    await u.clear(days)
    await u.type(days, '100')
    await u.click(screen.getByRole('button', { name: /^Guardar discos/i }))
    expect(await screen.findByText('Debe estar entre 183 y 730.')).toBeInTheDocument()
    await u.clear(days)
    await u.type(days, '300')
    await u.click(screen.getByRole('button', { name: /^Guardar discos/i }))
    await u.click(await screen.findByRole('button', { name: 'Sí, guardar' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(urls[0]).toContain('getUrl=40&idno=sto1')
    expect(calls[0]).toMatchObject({ DAYALARM: '300', DISKLIST: [{ DISK: 'D:', ENABLE: 1 }, { DISK: 'E:', ENABLE: 0 }], DISKWARNFLAG: '1' })
  })
})
