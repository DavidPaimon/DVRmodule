import { delay, http, HttpResponse } from 'msw'
import { buildMockFleetResponse, buildMockStatusResponse, type MockOptions } from './fleet'

/** Lee la lista de dispositivos pedida en el parámetro `json` (`{"devIdnos":"a,b"}` o `"*"`). */
function devIdnosOf(url: string): string[] | '*' {
  try {
    const raw = new URL(url).searchParams.get('json')
    const ids = (JSON.parse(raw ?? '{}') as { devIdnos?: string }).devIdnos
    return !ids || ids === '*' ? '*' : ids.split(',')
  } catch {
    return '*'
  }
}

/**
 * Handlers MSW del núcleo de Monitoreo (flota de ejemplo que se mueve en cada sondeo).
 * Pruebas: `server.use(...monitoreoHandlers())`. `npm run dev:mock`: añadir `...monitoreoHandlers()` a
 * `handlers` en `src/mocks/handlers.ts`.
 */
export function monitoreoHandlers(options: MockOptions & { latencyMs?: number } = {}) {
  let tick = 0
  const wait = () => (options.latencyMs ? delay(options.latencyMs) : Promise.resolve())
  return [
    http.get('/api/cms/StandardLoginAction_getUserVehicleExForIndex', async () => {
      await wait()
      return HttpResponse.json(buildMockFleetResponse(options))
    }),
    http.get('/api/cms/StandardPositionAction_statusEx', async ({ request }) => {
      await wait()
      tick += 1
      return HttpResponse.json(buildMockStatusResponse(devIdnosOf(request.url), { ...options, tick }))
    }),
    http.get('/api/cms/StandardPositionAction_refreshGpsStatus', async ({ request }) => {
      await wait()
      return HttpResponse.json(buildMockStatusResponse(devIdnosOf(request.url), { ...options, tick }))
    }),
    http.get('/api/cms/StandardReportAlarmAction_analysisLocation', async ({ request }) => {
      await wait()
      const latlng = new URL(request.url).searchParams.get('latlng') ?? ''
      return HttpResponse.json({ result: 0, mapLocation: [{ address: `Vía de prueba cerca de ${latlng}` }] })
    }),
  ]
}
