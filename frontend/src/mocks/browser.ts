import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { monitoreoHandlers } from '../features/monitoreo/__mocks__/handlers'
import { alarmsHandlers } from '../features/monitoreo/alarms/__mocks__/handlers'
import { videoHandlers } from '../features/monitoreo/video/__mocks__/handlers'
import { gruposHandlers } from '../features/monitoreo-grupos/__mocks__/handlers'
import { aimonitorHandlers } from '../features/aimonitor/__mocks__/handlers'
import { inicioHandlers } from '../features/inicio/__mocks__/handlers'
import { reproduccionHandlers } from '../features/reproduccion/__mocks__/handlers'

type Bundle = unknown[] | { handlers: unknown[] }
const flat = (b: Bundle) => (Array.isArray(b) ? b : b.handlers) as Parameters<typeof setupWorker>

// Solo `npm run dev:mock`: los tests importan lo que necesitan por su cuenta.
export const worker = setupWorker(
  ...handlers,
  ...flat(monitoreoHandlers() as Bundle),
  ...flat(alarmsHandlers() as Bundle),
  ...flat(videoHandlers() as Bundle),
  ...flat(gruposHandlers() as Bundle),
  ...flat(aimonitorHandlers() as Bundle),
  ...flat(inicioHandlers() as Bundle),
  ...flat(reproduccionHandlers() as Bundle),
)
