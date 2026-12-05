import { http, HttpResponse } from 'msw'

export interface VideoMockState {
  /** Cada comando recibido (para afirmar en pruebas): ruta + query + cuerpo. */
  commands: Array<{ path: string; query: Record<string, string>; body: unknown }>
  phrases: Array<{ id: number; content: string }>
  prefs: unknown[]
}

const q = (url: string): Record<string, string> => Object.fromEntries(new URL(url).searchParams.entries())

/**
 * Handlers MSW de comandos y consultas de video (SOLO mocks: nunca se envía nada a equipos reales). Formas según el código
 * del espejo autenticado (`issuedInformation.js`, `vehicleMediaFiles.js`, `siteInfo.js`).
 * `dev:mock`: añadir `...videoHandlers().handlers` a `handlers` en `src/mocks/handlers.ts`.
 */
export function videoHandlers(opts: { result?: number; phrases?: Array<{ id: number; content: string }>; media?: unknown[] } = {}) {
  const state: VideoMockState = { commands: [], phrases: [...(opts.phrases ?? [{ id: 1, content: 'Reduzca la velocidad' }])], prefs: [] }
  const answer = () => HttpResponse.json({ result: opts.result ?? 0 })
  const rec = (path: string) => async ({ request }: { request: Request }) => {
    const body = request.method === 'POST' ? await request.json().catch(() => undefined) : undefined
    state.commands.push({ path, query: q(request.url), body })
    return answer()
  }
  return {
    state,
    handlers: [
      http.get('/api/gw/user/2/7', rec('user/2/7')),
      http.get('/api/gw/user/2/15', rec('user/2/15')),
      http.post('/api/gw/user/2/5', rec('user/2/5')),
      http.post('/api/gw/user/2/74', rec('user/2/74')),
      http.post('/api/gw/gateway/2/9', rec('gateway/2/9')),
      http.post('/api/gw/gateway/2/50', rec('gateway/2/50')),
      http.post('/api/cms/StandardTTSAction_getFixedTtsInfoList', () => HttpResponse.json({ result: 0, infos: state.phrases })),
      http.post('/api/cms/StandardTTSAction_addFixedTtsInfo', ({ request }) => {
        const content = decodeURIComponent(q(request.url).content ?? '')
        state.phrases.push({ id: state.phrases.length + 1, content })
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/cms/StandardTTSAction_delFixedTtsInfo', ({ request }) => {
        state.phrases = state.phrases.filter((p) => String(p.id) !== q(request.url).ttsId)
        return HttpResponse.json({ result: 0 })
      }),
      http.post('/api/cms/StandardUserAction_setParamInfos', ({ request }) => {
        state.prefs.push(q(request.url))
        return HttpResponse.json({ result: 0 })
      }),
      ...(['photoList', 'audioList', 'videoList'] as const).map((k) =>
        http.get(`/api/cms/StandardReportMediaAction_${k}`, ({ request }) => {
          state.commands.push({ path: k, query: q(request.url), body: undefined })
          return HttpResponse.json({ result: 0, infos: opts.media ?? [], pagination: { currentPage: Number(q(request.url).currentPage ?? 1), totalPages: 2 } })
        }),
      ),
    ],
  }
}
