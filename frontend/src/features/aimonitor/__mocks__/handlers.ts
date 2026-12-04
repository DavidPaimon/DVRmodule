import { http, HttpResponse } from 'msw'
import type { AlarmBatch } from '../alarmSource'
import type { RawAlarm } from '../types'

export interface AimonitorMock {
  handled: Array<Record<string, string>>
  saved: Record<string, unknown[]>
  alarmFeedCalls: number
}

/** Alarma de ejemplo: `start` = inicio; si no, fin. `at` en minutos desde las 08:00. */
export function mockAlarm(devIdno: string, guid: string, over: Partial<RawAlarm> = {}): RawAlarm {
  return { guid, type: 800, stType: 800, info: 0, time: '2026-12-04 08:00:00', DevIDNO: devIdno, p1: 0, Gps: { jingDu: -74100000, weiDu: 4600000, sp: 520 }, desc: '', ...over }
}

export const mockBatch = (alarms: RawAlarm[], more = 0): AlarmBatch => ({ alarms, more })

/**
 * Handlers MSW del Monitor AI. Nunca tocan el CMS real ni la cola de alarmas: esa se simula con `createMemoryAlarmSource`.
 * `vehicleId` es el vid del vehículo con riesgo de ejemplo.
 */
export function aimonitorHandlers(opts: { vehicleId?: number; handleResult?: number; evidence?: 'ok' | 'empty' | 'error' } = {}) {
  const vid = opts.vehicleId ?? 1000
  const state: AimonitorMock = { handled: [], saved: {}, alarmFeedCalls: 0 }
  const rec = (name: string, q: URLSearchParams) => (state.saved[name] ??= []).push(JSON.parse(q.get('json') ?? '{}'))
  const handlers = [
    http.post('/api/rest/report/StandardZHScreenAction_loadSafetyMonitorInfo.action', () =>
      HttpResponse.json({
        result: 0,
        drivers: [{ id: 5, name: 'Ana Pérez', contact: '3001234567', licenseSrc: '', company: { name: 'COPETRAN' } }],
        riskScoreList: [
          { vehiID: vid, vehiIdno: 'AAA100', riskLevelCur: 3, riskLevelMax: 3, riskScoreCur: 88, companyName: 'COPETRAN', lowRiskLevelCountCur: 0, midRiskLevelCountCur: 1, highRiskLevelCountCur: 2 },
          { vehiID: vid + 1, vehiIdno: 'BBB200', riskLevelCur: 2, riskLevelMax: 2, riskScoreCur: 50, companyName: 'COPETRAN', lowRiskLevelCountCur: 0, midRiskLevelCountCur: 1, highRiskLevelCountCur: 0 },
        ],
        driverRiskList: [{ driverID: 5, driverName: 'Ana Pérez', riskLevelCur: 3, riskScoreCur: 70, companyName: 'COPETRAN', highRiskLevelCountCur: 1 }],
        aiAlarmShield: '', aiAlarmSoundEnableString: '800', aiArmSoundEnable: 0, aiAlarmWinEnableString: '800', aiArmWinEnable: 1, aiArmWinOccasion: 1, protocol_: '-1',
      }),
    ),
    http.post('/api/rest/report/StandardZHScreenAction_loadVehicleRiskScoreInfo.action', () =>
      HttpResponse.json({ result: 0, riskScoreList: [{ vehiID: vid, vehiIdno: 'AAA100', riskLevelCur: 3, riskScoreCur: 88, companyName: 'COPETRAN' }, { vehiID: vid + 1, vehiIdno: 'BBB200', riskLevelCur: 3, riskScoreCur: 95, companyName: 'COPETRAN' }] }),
    ),
    http.post('/api/rest/report/StandardZHScreenAction_loadDriverRiskScoreInfo.action', () => HttpResponse.json({ result: 0, driverRiskList: [{ driverID: 5, driverName: 'Ana Pérez', riskLevelCur: 3, riskScoreCur: 70, companyName: 'COPETRAN' }] })),
    http.post('/api/rest/report/StandardReportAlarmSuBiao_alarmEvidence.action', () => {
      if (opts.evidence === 'error') return HttpResponse.json({ code: 'cms_error', message: 'Falla de prueba' }, { status: 422 })
      if (opts.evidence === 'empty') return HttpResponse.json({ result: 0, infos: [], images: [], vedios: [] })
      return HttpResponse.json({ result: 0, infos: [{}], images: [{ fsl: '/img/1.jpg' }], vedios: [{ fsl: '/v/1.mp4', wfsl: '/v/1.web.mp4' }] })
    }),
    http.post('/api/cms/StandardPositionAction_saveAlarmHandle', ({ request }) => {
      state.handled.push(JSON.parse(new URL(request.url).searchParams.get('json') ?? '{}'))
      return HttpResponse.json({ result: opts.handleResult ?? 0 })
    }),
    http.post('/api/cms/StandardPositionAction_saveAlarmShield', ({ request }) => { rec('shield', new URL(request.url).searchParams); return HttpResponse.json({ result: 0 }) }),
    http.post('/api/cms/StandardPositionAction_saveAlarmWinEnable', ({ request }) => { rec('win', new URL(request.url).searchParams); return HttpResponse.json({ result: 0 }) }),
    http.post('/api/cms/StandardPositionAction_saveAlarmSoundEnable', ({ request }) => { rec('sound', new URL(request.url).searchParams); return HttpResponse.json({ result: 0 }) }),
    // Si algo intentara consumir la cola real a través del BFF, el contador lo delata.
    http.post('/api/alarms/feed', () => {
      state.alarmFeedCalls += 1
      return HttpResponse.json({ alarmlist: [], more: 0 })
    }),
  ]
  return { handlers, state }
}
