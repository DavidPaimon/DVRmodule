import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { queryClient } from '../shared/api/queryClient'
import { server } from './server'

configure({ asyncUtilTimeout: 5000 })

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
// Precarga los módulos de ruta (lazy): su primera transformación en jsdom tarda segundos y agotaba
// el tiempo de espera del primer test de cada archivo cuando la máquina está cargada.
beforeAll(async () => {
  await Promise.all([
    import('../features/auth/LoginPage'),
    import('../features/shell/AppShell'),
    import('../features/navigation/SectionPage'),
    import('../features/navigation/FunctionPage'),
    import('../app/NotFoundPage'),
    import('../features/reportes/ReportRoute'),
    import('../features/reportes/ReportsHome'),
  ])
}, 120_000)
afterEach(() => {
  cleanup()
  server.resetHandlers()
  queryClient.clear()
  localStorage.clear()
  document.cookie = 'dvr_csrf=; Max-Age=0; Path=/'
})
afterAll(() => server.close())

if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}
