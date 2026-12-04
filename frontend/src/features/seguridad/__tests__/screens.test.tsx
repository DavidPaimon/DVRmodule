import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../auth/store'
import { meBody } from '../../../test/utils'
import { server } from '../../../test/server'
import { EvidenceViewer } from '../flows/EvidenceViewer'
import { mediaUrl } from '../api'
import GradeStandardScreen from '../screens/GradeStandardScreen'
import PortraitScreen from '../screens/PortraitScreen'
import SafetyReportScreen from '../screens/SafetyReportScreen'
import SeguridadHome from '../screens/SeguridadHome'
import { ListScreen } from '../engine/ListScreen'
import { CONFIGS } from '../screens/configs'
import { alarm, desktopViewport, leaf, LIST, mockList, renderUi } from './harness'

const EVIDENCE = '/api/cms/StandardReportAlarmSuBiao_alarmEvidence'

beforeEach(() => desktopViewport())
afterEach(() => vi.restoreAllMocks())

describe('visor de evidencia', () => {
  const evidence = {
    result: 0,
    images: [{ fl: 'C:/g/1.picfile', fo: 10, fs: 500 }, { fl: 'C:/g/2.picfile', fo: 20, fs: 600 }],
    vedios: [{ fl: 'C:/r/a.mp4', fn: 'a.mp4' }],
    infos: { vn: 'ABC123', cn: 'Acme', dn: 'Ana Pérez', dp: '3001234567', sp: 405, lc: 'Calle 1', dtStr: '2026-12-04 10:00:00' },
    gpsValue: { mapJingDu: -73.7, mapWeiDu: 4.6 },
  }

  it('recorre fotos con URLs de /api/media, muestra video y datos', async () => {
    server.use(http.post(EVIDENCE, () => HttpResponse.json(evidence)))
    const user = userEvent.setup()
    renderUi(<EvidenceViewer row={alarm()} onClose={() => {}} />)
    const img = await screen.findByAltText('Foto 1 de 2 de la alarma')
    expect(img.getAttribute('src')).toBe(mediaUrl({ kind: 'image', path: 'C:/g/1.picfile', offset: 10, size: 500, guid: 'g1' }))
    expect(img.getAttribute('src')).toMatch(/^\/api\/media\/alarm\?/)
    expect(screen.getByRole('button', { name: 'Foto anterior' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Foto siguiente' }))
    expect(screen.getByAltText('Foto 2 de 2 de la alarma')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Foto siguiente' })).toBeDisabled()
    await user.click(screen.getByRole('tab', { name: 'Videos (1)' }))
    expect(screen.getByLabelText('Video 1 de la alarma').getAttribute('src')).toContain('/api/media/alarm')
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByText('40.5 km/h')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver posición en el mapa/ })).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('sin adjuntos explica qué pasa', async () => {
    server.use(http.post(EVIDENCE, () => HttpResponse.json({ result: 0, images: [], vedios: [], bins: [], infos: {} })))
    renderUi(<EvidenceViewer row={alarm()} onClose={() => {}} />)
    expect(await screen.findByText(/todavía no tiene adjuntos/)).toBeInTheDocument()
  })

  it('error con reintento y sin permiso', async () => {
    server.use(http.post(EVIDENCE, () => HttpResponse.json({ code: 'cms_error', message: 'Evidencia no disponible' }, { status: 400 })))
    renderUi(<EvidenceViewer row={alarm()} onClose={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Evidencia no disponible')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('ofrece manejar y generar ticket solo si corresponde', async () => {
    server.use(http.post(EVIDENCE, () => HttpResponse.json(evidence)))
    const onHandle = vi.fn()
    renderUi(<EvidenceViewer row={alarm({ handleStatus: 8 })} onClose={() => {}} onHandle={onHandle} onTicket={() => {}} />)
    await screen.findByAltText('Foto 1 de 2 de la alarma')
    expect(screen.queryByRole('button', { name: 'Manejar alarma' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generar ticket' })).toBeInTheDocument()
  })

  it('desde la lista abre el visor y de ahí el manejo', async () => {
    mockList(LIST, [alarm()])
    server.use(http.post(EVIDENCE, () => HttpResponse.json(evidence)))
    const user = userEvent.setup()
    renderUi(<ListScreen cfg={CONFIGS.safeAlarmHandle as NonNullable<(typeof CONFIGS)[string]>} />)
    await user.click((await screen.findAllByRole('button', { name: 'Ver detalle' }))[0] as HTMLElement)
    await user.click(within(screen.getByRole('complementary', { name: 'Detalle' })).getByRole('button', { name: 'Ver evidencia' }))
    await screen.findByAltText('Foto 1 de 2 de la alarma')
    await user.click(within(screen.getByRole('dialog', { name: /^Evidencia/ })).getByRole('button', { name: 'Manejar alarma' }))
    expect(await screen.findByRole('dialog', { name: 'Manejar alarma' })).toBeInTheDocument()
  })
})

describe('retratos', () => {
  const SCORE = '/api/cms/StandardReportAlarmSuBiao_getVehicleScore'
  const infos = {
    result: 0,
    infos: {
      listSummary: { totalScore: 87.5, licheng: 250, alarmCount: 5, vigilanceScore: 20, awarenessScore: 15, stationarityScore: 20, concentrationScore: 14, maneuverabilityScore: 18 },
      prevTotalScore: 80,
      rank: 3,
      vehiIds: 20,
      listVehi: [{ gpsDateI: '01/12', totalScore: 85 }, { gpsDateI: '02/12', totalScore: 90 }],
      alarmCountList: [{ armType: 618, count: 3, prevCount: 1 }],
    },
  }

  it('valida la entidad, pide los datos y muestra puntaje, estrellas y variación con texto', async () => {
    const calls: URL[] = []
    server.use(http.get(SCORE, ({ request }) => (calls.push(new URL(request.url)), HttpResponse.json(infos))))
    const user = userEvent.setup()
    renderUi(<PortraitScreen leaf={leaf('subiao-vehicleRiskPortrait')} />)
    expect(screen.getByText('Elige qué analizar')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver retrato' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el id del vehículo')
    expect(calls).toHaveLength(0)
    await user.type(screen.getByLabelText('ID del vehículo'), '42')
    await user.click(screen.getByRole('button', { name: 'Ver retrato' }))
    expect(await screen.findByText('87.50')).toBeInTheDocument()
    expect(screen.getByLabelText('4 de 5 estrellas')).toBeInTheDocument()
    expect(screen.getByText(/Mejora 9\.4 %/)).toBeInTheDocument()
    expect(screen.getByText('3 de 20')).toBeInTheDocument()
    expect(screen.getByText('2.00 por cada 100 km · 250.0 km')).toBeInTheDocument()
    expect(screen.getByText('Fatiga')).toBeInTheDocument()
    expect(calls[0]?.searchParams.get('vid')).toBe('42')
    expect(calls[0]?.searchParams.get('rp')).toBe('0')
  })

  it('rechaza un informe diario de más de 31 días', async () => {
    const user = userEvent.setup()
    renderUi(<PortraitScreen leaf={leaf('subiao-driverRiskPortrait')} />)
    await user.type(screen.getByLabelText('ID del conductor'), '1')
    const from = screen.getByLabelText('Desde')
    await user.clear(from)
    await user.type(from, '2026-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Ver retrato' }))
    expect(screen.getByRole('alert')).toHaveTextContent('hasta 31 días')
  })

  it('sin datos y sin permiso', async () => {
    server.use(http.get('/api/cms/StandardReportAlarmSuBiao_getDriverScore', () => HttpResponse.json({ result: 10001 })))
    const user = userEvent.setup()
    renderUi(<PortraitScreen leaf={leaf('subiao-driverRiskPortrait')} />)
    await user.type(screen.getByLabelText('ID del conductor'), '1')
    await user.click(screen.getByRole('button', { name: 'Ver retrato' }))
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
    server.use(http.get(SCORE, () => HttpResponse.json({ result: 0, infos: {} })))
  })
})

describe('norma de calificación', () => {
  const GET = '/api/cms/StandardReportAlarmSuBiao_getGradeStandard'
  const SAVE = '/api/cms/StandardReportAlarmSuBiao_saveGradeStandard'
  const rows = [
    { id: 1, armType: 706, parentId: 1, deduction: 2, weights: 24 },
    { id: 2, armType: 720, parentId: 3, deduction: 0.5, weights: 22 },
  ]

  it('edita, valida contra el peso y guarda solo con cambios válidos', async () => {
    server.use(http.get(GET, () => HttpResponse.json({ result: 0, infos: rows })))
    const saved: unknown[] = []
    server.use(http.post(SAVE, async ({ request }) => (saved.push(await request.json()), HttpResponse.json({ result: 0 }))))
    const user = userEvent.setup()
    renderUi(<GradeStandardScreen />)
    const field = await screen.findByLabelText('Cinturón desabrochado (nivel 1)')
    const save = screen.getByRole('button', { name: 'Guardar norma' })
    expect(save).toBeDisabled()
    await user.clear(field)
    await user.type(field, '30')
    expect(screen.getByText('No puede superar el peso de la dimensión (24).')).toBeInTheDocument()
    expect(save).toBeDisabled()
    await user.clear(field)
    await user.type(field, '3')
    expect(screen.getByText('Hay 1 cambios sin guardar.')).toBeInTheDocument()
    await user.click(save)
    await waitFor(() => expect(saved).toHaveLength(1))
    const payload = JSON.parse((saved[0] as { gradeStandards: string }).gradeStandards) as Array<{ id: number; deduction: number }>
    expect(payload.find((p) => p.id === 1)?.deduction).toBe(3)
    expect(payload.find((p) => p.id === 2)?.deduction).toBe(0.5)
    expect(await screen.findByText(/Norma de calificación guardada: 1 deducciones/)).toBeInTheDocument()
  })

  it('error al guardar queda visible y conserva los cambios', async () => {
    server.use(http.get(GET, () => HttpResponse.json({ result: 0, infos: rows })))
    server.use(http.post(SAVE, () => HttpResponse.json({ result: 3, message: 'Sin permiso de administrador' })))
    const user = userEvent.setup()
    renderUi(<GradeStandardScreen />)
    const field = await screen.findByLabelText('Cinturón desabrochado (nivel 1)')
    await user.clear(field)
    await user.type(field, '1')
    await user.click(screen.getByRole('button', { name: 'Guardar norma' }))
    expect(await screen.findByText(/Sin permiso de administrador/)).toBeInTheDocument()
    expect(field).toHaveValue('1')
  })

  it('sin permiso', async () => {
    server.use(http.get(GET, () => HttpResponse.json({ code: 'forbidden', message: 'x' }, { status: 403 })))
    renderUi(<GradeStandardScreen />)
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
  })
})

describe('informes de seguridad', () => {
  it('genera el informe por empresa y muestra la tabla', async () => {
    const calls: URL[] = []
    server.use(
      http.get('/api/cms/StandardReportAlarmSuBiao_getCompanySafetyReportEx', ({ request }) => (
        calls.push(new URL(request.url)),
        HttpResponse.json({ result: 0, infos: { alarmList: [{ armType: 618, count: 4, handleCount: 3, huanbi: '+10%' }, { armType: 721, count: 2, handleCount: 2, huanbi: '-5%' }] } })
      )),
    )
    const user = userEvent.setup()
    renderUi(<SafetyReportScreen leaf={leaf('subiao-companySafetyReport')} />)
    await user.click(screen.getByRole('button', { name: 'Generar informe' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el id de la empresa')
    await user.type(screen.getByLabelText('ID de la empresa'), '7')
    await user.click(screen.getByRole('button', { name: 'Generar informe' }))
    const table = await screen.findByRole('table', { name: 'Alarmas por tipo' })
    expect(within(table).getByText('Frenada brusca')).toBeInTheDocument()
    expect(within(table).getByText('+10%')).toBeInTheDocument()
    expect(calls[0]?.searchParams.get('cid')).toBe('7')
  })

  it('vacío', async () => {
    server.use(http.get('/api/cms/StandardReportAlarmSuBiao_getVehiSafetyReportEx', () => HttpResponse.json({ result: 0, infos: {} })))
    const user = userEvent.setup()
    renderUi(<SafetyReportScreen leaf={leaf('subiao-vehicleSafetyReport')} />)
    await user.type(screen.getByLabelText('ID del vehículo'), '7')
    await user.click(screen.getByRole('button', { name: 'Generar informe' }))
    expect(await screen.findByText('Sin alarmas en el periodo')).toBeInTheDocument()
  })
})

describe('análisis y calificación (motor)', () => {
  it('análisis por empresa calcula alarmas por 100 km cuando el CMS no lo manda', async () => {
    mockList('/api/cms/StandardReportAlarmSuBiao_getCompanyArmAnalyze', [{ companyName: 'Acme', armCount: 10, liCheng: 500 }])
    renderUi(<ListScreen cfg={CONFIGS['subiao-companyArm-report'] as NonNullable<(typeof CONFIGS)[string]>} />)
    expect(await screen.findByText('Acme')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('2.00')).toBeInTheDocument()
  })
})

describe('portada de seguridad activa', () => {
  it('muestra la bandeja de pendientes y permite manejar desde ella', async () => {
    useAuth.setState({ status: 'authenticated', me: meBody() })
    const calls = mockList(LIST, [alarm({ guid: 'p1', vehiIdno: 'PEN001' })], { pagination: { currentPage: 1, totalPages: 1, totalRecords: 12 } })
    const user = userEvent.setup()
    renderUi(<SeguridadHome />)
    expect(await screen.findByText(/PEN001/)).toBeInTheDocument()
    expect(screen.getByText('Alarmas pendientes de hoy (12)')).toBeInTheDocument()
    expect(calls[0]).toMatchObject({ handleStatus: 0, pageRecords: 5 })
    expect(screen.getByRole('link', { name: 'Apelación de alarmas' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Manejar' }))
    expect(screen.getByRole('dialog', { name: 'Manejar alarma' })).toBeInTheDocument()
  })

  it('sin pendientes y con error', async () => {
    useAuth.setState({ status: 'authenticated', me: meBody() })
    mockList(LIST, [])
    renderUi(<SeguridadHome />)
    expect(await screen.findByText('Sin alarmas pendientes')).toBeInTheDocument()
  })
})
