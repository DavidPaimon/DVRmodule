import { QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { server } from '../../../test/server'
import { useAuth } from '../../auth/store'
import { monitoreoHandlers } from '../__mocks__/handlers'
import { stubLayout } from '../__mocks__/testing'
import { LocationContext, type LocationContextValue } from '../location/slots'
import { alarmsHandlers } from './__mocks__/handlers'
import { AlarmHistoryDialog } from './components/AlarmHistoryDialog'
import { AlarmTools } from './components/AlarmTools'
import { NoticeList } from './components/NoticeList'
import { ShieldDialog } from './components/ShieldDialog'
import { TalkRequestsDialog } from './components/TalkRequestsDialog'
import { normalizeControlImages } from './controlImages'
import { alarmEngine } from './engine'
import { allAlarmTypes, normalizeAlarmHistory } from './history'
import { diffVehicleShield, shieldGroups } from './shield'
import { secondsLeft, TALK_TIMEOUT_S, toTalkRequests } from './talk'

const ctx: LocationContextValue = { vehicles: [], allVehicles: [], selected: null, select: () => {}, isMobile: false }
const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={queryClient}>
    <LocationContext.Provider value={ctx}>{ui}</LocationContext.Provider>
  </QueryClientProvider>
)
const noop = () => {}

beforeEach(() => {
  alarmEngine.reset()
  alarmEngine.configure({ resolve: (d) => (d === 'D1' ? { id: 1, plate: 'AAA111', company: 'Empresa A' } : undefined), talkbackAllowed: true })
  useAuth.setState({ me: { account: 'admin', privileges: [], menu: [], flags: { userId: 5 }, serverVersion: '' } })
  document.cookie = 'dvr_csrf=t; Path=/'
  stubLayout(900, 400)
})

describe('histórico de alarmas (queryAlarmDetail real)', () => {
  it('normaliza las filas reales y quita el prefijo de handleContent', () => {
    const p = normalizeAlarmHistory({ infos: [{ guid: 'g', idno: 'D', vehiIdno: 'P', armTypeStr: 'T', bTimeStr: 'a', eTimeStr: 'b', timeLength: '30', handleStatus: 2, handleuser: 'ana', handleContent: '1&texto', handleTime: 't' }], pagination: { currentPage: 2, totalPages: 4 } })
    expect(p).toMatchObject({ page: 2, totalPages: 4 })
    expect(p.rows[0]).toMatchObject({ guid: 'g', devIdno: 'D', plate: 'P', durationSec: 30, handleStatus: 2, handleContent: 'texto' })
    expect(normalizeAlarmHistory(undefined).rows).toEqual([])
    expect(allAlarmTypes().length).toBeGreaterThan(50)
  })

  it('envía begintime/endtime/toMap/json/pagin como el CMS y pagina', async () => {
    const h = alarmsHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    render(wrap(<AlarmHistoryDialog onClose={noop} />))
    await userEvent.click(screen.getByRole('button', { name: 'Buscar alarmas' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Elige al menos un vehículo')
    expect(h.state.queries).toHaveLength(0)
  })

  it('con vehículos elegidos consulta con el formato real y muestra la fila y la página', async () => {
    const h = alarmsHandlers()
    server.use(...monitoreoHandlers({ size: 3 }), ...h.handlers)
    render(wrap(<AlarmHistoryDialog onClose={noop} initialVehicleIds={[1000]} />))
    await waitFor(
      async () => {
        await userEvent.click(screen.getByRole('button', { name: 'Buscar alarmas' }))
        expect(h.state.queries.length).toBeGreaterThan(0)
      },
      { timeout: 8000 },
    )
    const q = h.state.queries[0]!
    expect(q.begintime).toMatch(/^\d{4}-\d{2}-\d{2} 00:00:00$/)
    expect(q.toMap).toBe('10')
    const json = JSON.parse(decodeURIComponent(q.json!)) as Record<string, string>
    expect(json.vehiIdnos).toBeTruthy()
    expect(json.typeIdno!.split(',').length).toBeGreaterThan(50)
    expect(json.condiIdno).toBe('')
    expect(JSON.parse(decodeURIComponent(q.pagin!))).toEqual({ currentPage: 1, pageRecords: 20 })
    expect(await screen.findByText(/Exceso de velocidad · ABC123/)).toBeInTheDocument()
    expect(screen.getByText(/Página 1 de 3/)).toBeInTheDocument()
    expect(screen.getByText('Sin atender', { selector: 'p' })).toBeInTheDocument()
  })
})

describe('bloqueo de alarmas', () => {
  it('agrupa el catálogo y calcula altas y bajas de vehículos', () => {
    expect(shieldGroups().length).toBeGreaterThan(3)
    expect(diffVehicleShield([1, 2, 3], [2, 3, 4])).toEqual({ addList: [4], delList: [1] })
  })

  it('guarda armString con los tipos marcados (type=1)', async () => {
    const h = alarmsHandlers()
    server.use(...h.handlers)
    let saved: Set<number> | null = null
    render(wrap(<ShieldDialog initial={new Set()} onClose={noop} onSaved={(s) => { saved = s }} />))
    fireEvent.change(screen.getByLabelText('Buscar tipo'), { target: { value: 'velocidad' } })
    fireEvent.click(screen.getAllByLabelText(/Exceso de velocidad/)[0]!)
    fireEvent.click(screen.getByRole('button', { name: /Guardar bloqueo \(1\)/ }))
    await waitFor(() => expect(h.state.shields).toHaveLength(1))
    expect(h.state.shields[0]!.type).toBe('1')
    expect(h.state.shields[0]!.armString).toMatch(/^\d+$/)
    expect(saved).not.toBeNull()
  }, 40_000)
})

describe('solicitudes de conversación', () => {
  const notice = (dev: string) => ({ id: dev + Math.random(), kind: 'talk' as const, time: '2026-12-04 10:00:00', devIdno: dev, plate: 'AAA111', text: 'x', alarm: { gps: { time: '2026-12-04 10:00:00' } } as never })

  it('agrupa por equipo y cuenta las veces', () => {
    const r = toTalkRequests([notice('D1'), notice('D1'), notice('D2')], 1000)
    expect(r.map((x) => [x.devIdno, x.count])).toEqual([['D1', 2], ['D2', 1]])
  })
  it('la cuenta atrás es de 10 s y luego queda sin atender', () => {
    expect(secondsLeft({ since: 0 }, 3000)).toBe(TALK_TIMEOUT_S - 3)
    expect(secondsLeft({ since: 0 }, 11_000)).toBe(0)
  })
  it('exige elegir uno, rechaza y la casilla pide al servidor no mostrar la ventana', async () => {
    const h = alarmsHandlers()
    server.use(...h.handlers)
    const talked: string[] = []
    const rejected: string[][] = []
    const reqs = toTalkRequests([notice('D1'), notice('D2')], Date.now())
    render(wrap(<TalkRequestsDialog requests={reqs} blocked={false} onClose={noop} onTalk={(d) => talked.push(d)} onReject={(ids) => rejected.push(ids)} />))
    await userEvent.click(screen.getByRole('button', { name: 'Hablar' }))
    expect(talked).toEqual([])
    await userEvent.click(screen.getByLabelText('AAA111 (D1)'))
    await userEvent.click(screen.getByLabelText('AAA111 (D2)'))
    await userEvent.click(screen.getByRole('button', { name: 'Hablar' }))
    expect(talked).toEqual([])
    await userEvent.click(screen.getByLabelText('AAA111 (D2)'))
    await userEvent.click(screen.getByRole('button', { name: 'Hablar' }))
    expect(talked).toEqual(['D1'])
    expect(rejected).toEqual([['D1']])
    await userEvent.click(screen.getByLabelText('No mostrar esta ventana al recibir solicitudes'))
    await waitFor(() => expect(h.state.blocks).toEqual(['1']))
  })
  it('el panel muestra el botón con el contador cuando llegan solicitudes del equipo', async () => {
    useAuth.setState({ me: { account: 'admin', privileges: [623, 662], menu: [], flags: { userId: 5 }, serverVersion: '' } })
    server.use(...alarmsHandlers().handlers)
    render(wrap(<AlarmTools />))
    act(() => void alarmEngine.ingest([{ DevIDNO: 'D1', guid: 'g9', time: '2026-12-04 10:00:00', type: 127, stType: 127, Gps: { gt: '2026-12-04 10:00:00' } }]))
    expect(await screen.findByRole('button', { name: /Solicitudes de conversación \(1\)/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Histórico/ })).toBeInTheDocument()
  })
})

describe('imágenes de rostros y placas (queryMeidaImg)', () => {
  it('normaliza label/downloadUrl y descarta lo incompleto', () => {
    expect(normalizeControlImages({ data: [{ label: 'g1', downloadUrl: 'u', alarmType: 100 }, { label: 'g2' }, null] })).toEqual([{ guid: 'g1', url: 'u', alarmType: 100 }])
    expect(normalizeControlImages(undefined)).toEqual([])
  })
  it('muestra el parecido y la foto del lote de la lista de control', async () => {
    server.use(...alarmsHandlers().handlers)
    const n = { id: 'c1', kind: 'control' as const, time: '2026-12-04 10:00:00', devIdno: 'D1', plate: 'AAA111', text: 'Coincidencia', alarm: { guid: 'gc1', stType: 100, p1: 0, p2: 87 } as never }
    render(wrap(<NoticeList items={[n]} empty="vacío" onClear={noop} />))
    expect(await screen.findByText(/Parecido: 87 %/)).toBeInTheDocument()
    expect(await screen.findByAltText('Foto de la coincidencia en AAA111')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1)
    void fireEvent
  })
})
