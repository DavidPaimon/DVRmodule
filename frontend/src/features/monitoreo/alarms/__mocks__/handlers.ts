import { http, HttpResponse } from 'msw'

export interface AlarmMockState {
  /** Cuerpos recibidos en la atención (para afirmar en pruebas). */
  handled: unknown[]
  polls: number
  /** Consultas del histórico (query de `queryAlarmDetail`). */
  queries: Array<Record<string, string>>
  /** Guardados de bloqueo de alarmas (por tipo y por vehículo). */
  shields: Array<Record<string, string>>
  /** Valores enviados por la casilla de solicitudes de conversación. */
  blocks: string[]
}

const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))

const pad = (n: number) => String(n).padStart(2, '0')
export const serverTime = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`

/**
 * Handlers MSW de alarmas en vivo. `alarmsHandlers({ batches })`: cada sondeo (`POST /api/gw/user/66/11`) entrega el
 * siguiente lote de `batches` (los dispositivos pedidos se ignoran; usa `DevIDNO` reales en cada alarma).
 * `dev:mock`: añadir `...alarmsHandlers()` a `handlers` en `src/mocks/handlers.ts`.
 */
export function alarmsHandlers(opts: { batches?: unknown[][]; more?: number[]; handleError?: boolean; delayMs?: number; history?: unknown[] } = {}) {
  const state: AlarmMockState = { handled: [], polls: 0, queries: [], shields: [], blocks: [] }
  const batches = opts.batches ?? []
  return {
    state,
    handlers: [
      http.post('/api/gw/user/66/11', () => {
        const i = state.polls++
        return HttpResponse.json({ result: 0, more: opts.more?.[i] ?? 0, alarmlist: batches[i] ?? [] })
      }),
      http.post('/api/gw/user/2/124', async ({ request }) => {
        if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs))
        state.handled.push(await request.json())
        if (opts.handleError) return HttpResponse.json({ code: 'cms_error', message: 'El servidor rechazó la atención.' }, { status: 422 })
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/rest/report/alarm_appeal/getAlarmAppealByGuidStr', () => HttpResponse.json({ data: [] })),
      http.post('/api/rest/report/StandardReportAlarmSuBiao_alarmEvidence.action', () =>
        HttpResponse.json({
          result: 0,
          infos: { dn: 'Ana Pérez', dp: '3000000000' },
          images: [{ fsl: 'http://cms.example/MobileAction_imageName.action?FPATH=%252Fdata%252Fa.jpg&FLENGTH=100&FOFFSET=0' }],
          vedios: [],
        }),
      ),
      http.post('/api/cms/StandardPositionAction_queryAlarmDetail', ({ request }) => {
        const u = new URL(request.url)
        state.queries.push(Object.fromEntries(u.searchParams.entries()))
        return HttpResponse.json({
          result: 0,
          pagination: { currentPage: 1, totalPages: 3 },
          infos: opts.history ?? [{ guid: 'g1', idno: 'DEV001', vehiIdno: 'ABC123', companyName: 'Empresa', armTypeStr: 'Exceso de velocidad', armType: 11, bTimeStr: '2026-12-01 10:00:00', eTimeStr: '2026-12-01 10:05:00', timeLength: 300, startPosition: 'Av. Central', armInfoDesc: '', handleStatus: 0, handleuser: '', handleContent: '', handleTime: '' }],
        })
      }),
      http.post('/api/cms/StandardPositionAction_saveAlarmShield', ({ request }) => {
        state.shields.push(Object.fromEntries(new URL(request.url).searchParams.entries()))
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/cms/StandardVehicleAlarmShieldAction_mergeVehicleAlarmShield', ({ request }) => {
        state.shields.push(Object.fromEntries(new URL(request.url).searchParams.entries()))
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/cms/StandardServerAction_toBlockIntercomRequests', ({ request }) => {
        state.blocks.push(new URL(request.url).searchParams.get('dataValue') ?? '')
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/rest/media/queryMeidaImg', async ({ request }) => {
        const { guids } = (await request.json()) as { guids: string[] }
        return HttpResponse.json({ result: 0, data: guids.map((g) => ({ label: g, alarmType: 100, downloadUrl: 'http://cms.example/MobileAction_imageName.action?FPATH=%252Fdata%252Fface.jpg&FLENGTH=100&FOFFSET=0' })) })
      }),
      http.get('/api/media/alarm-image', () => new HttpResponse(PNG, { headers: { 'Content-Type': 'image/png' } })),
      http.get('/api/cms/StandardTTSAction_getLastMsg', () => HttpResponse.json({ result: 0, infos: [], listTTs: [{ id: 1, type: 1, content: 'Por favor reduzca la velocidad' }] })),
      http.get('/api/cms/StandardAlarmMotionAction_findAlarmMotion', () => HttpResponse.json({ result: 0, motions: [] })),
      http.get('/api/cms/StandardHttpSendAction_setRiskLevel', () => HttpResponse.json({ code: 200, data: { level: 3, transportDocument: { enterprise: 'Transportes Demo' } } })),
    ],
  }
}
