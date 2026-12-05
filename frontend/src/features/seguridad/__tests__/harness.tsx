import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, vi } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { ToastViewport } from '../../../shared/ui'
import { server } from '../../../test/server'
import { meBody } from '../../../test/utils'
import { useAuth } from '../../auth/store'
import type { MenuLeaf } from '../../navigation/menuMap'

export const LIST = '/api/rest/report/StandardReportAlarmSuBiao_detail.action'
export const GW_HANDLE = '/api/gw/user/2/124'
export const LEGACY_HANDLE = '/api/cms/StandardPositionAction_saveAlarmHandle'

/** Respuestas por defecto (cuenta y frases); cada prueba puede sustituirlas con `server.use` antes de renderizar. */
beforeEach(() => {
  server.use(
    http.get('/api/cms/StandardLoginAction_loadIndexCommData', () => HttpResponse.json({ result: 0, mapConfig: { userId: 7 } })),
    http.get('/api/cms/StandardTTSAction_getLastMsg', () => HttpResponse.json({ result: 0, infos: [], listTTs: [] })),
  )
})

export function setCsrf() {
  document.cookie = 'dvr_csrf=test; Path=/'
}

export function renderUi(ui: ReactElement, opts: { privileges?: number[] } = {}) {
  setCsrf()
  useAuth.setState({ status: 'authenticated', me: meBody({ privileges: opts.privileges ?? [158, 656] }) })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {ui}
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

export const leaf = (name: string): MenuLeaf => ({ name, label: name, section: 'seguridad', path: [], to: `/s/seguridad/${name}` })

export const alarm = (o: Record<string, unknown> = {}) => ({
  guid: 'g1',
  vehiIdno: 'ABC123',
  armType: 618,
  devIdno: 'D1',
  handleStatus: 0,
  plateType: 1,
  createTime: Date.now() - 3_600_000,
  bTimeStr: '2026-12-04 10:00:00',
  driverInfo: 'Ana Pérez',
  companyName: 'Acme',
  imgInfo: 2,
  startSpeed: 405,
  timeLength: '5秒',
  ...o,
})

export function mockList(url: string, rows: unknown[], extra: Record<string, unknown> = {}) {
  const calls: Array<Record<string, unknown>> = []
  server.use(
    http.post(url, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      calls.push(body)
      const page = Number(body.currentPage ?? 1)
      return HttpResponse.json({ result: 0, infos: rows, pagination: { currentPage: page, totalPages: 1, totalRecords: rows.length }, ...extra })
    }),
  )
  return calls
}

/** Simula un móvil de 375 px. */
export function mobileViewport() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) =>
      ({
        matches: q.includes('max-width: 767px'),
        media: q,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )
}

/** Simula un monitor de 1366 px (panel lateral de detalle). */
export function desktopViewport() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) =>
      ({
        matches: q.includes('min-width: 1024px'),
        media: q,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )
}
