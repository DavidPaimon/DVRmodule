import { http, HttpResponse } from 'msw'

export interface GruposMockState {
  /** `sp` guardado (texto JSON). */
  sp: string | null
  saved: string[]
  trackCalls: number
}

/**
 * Handlers MSW de «Monitoreo por grupos» y «Multi-seguimiento». Nunca tocan el CMS real.
 * Se combinan con `monitoreoHandlers()` (flota y estado).
 */
export function gruposHandlers(init: { sp?: string | null; saveResult?: number; pointsPerVehicle?: number } = {}) {
  const state: GruposMockState = { sp: init.sp ?? null, saved: [], trackCalls: 0 }
  const handlers = [
    http.get('/api/cms/StandardLoginAction_loadIndexCommData', () =>
      HttpResponse.json({ result: 0, groupMonitorData: state.sp ? { id: 1, tp: 7, sp: state.sp } : null }),
    ),
    http.post('/api/cms/StandardUserAction_saveParamInfos', ({ request }) => {
      const sp = new URL(request.url).searchParams.get('strParam') ?? ''
      if ((init.saveResult ?? 0) === 0) {
        state.saved.push(sp)
        state.sp = sp
      }
      return HttpResponse.json({ result: init.saveResult ?? 0 })
    }),
    http.post('/api/rest/report/StandardTrackAction_query.action', ({ request }) => {
      state.trackCalls += 1
      const q = new URL(request.url).searchParams
      const page = Number(q.get('currentPage') ?? 1)
      const n = init.pointsPerVehicle ?? 40
      const vid = Number(q.get('vehiIdno') ?? 0)
      const infos = page > 1 ? [] : Array.from({ length: n }, (_, i) => ({
        gpsTime: `2026-12-04 08:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`,
        isGpsValid: true, geocoderLat: 4.6 + vid * 0.001 + i * 0.0005, geocoderLng: -74.1 + i * 0.0005,
      }))
      return HttpResponse.json({ result: 0, infos, cacheKey: 'k1', pagination: { currentPage: page } })
    }),
  ]
  return { handlers, state }
}
