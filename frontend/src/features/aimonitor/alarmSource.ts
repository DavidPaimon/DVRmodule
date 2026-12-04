import { request } from '../../shared/api/client'
import type { RawAlarm } from './types'

/**
 * ACCESO AISLADO A LA COLA DE ALARMAS DEL SERVIDOR.
 *
 * Contexto (análisis 15, §0): CMSV6 entrega las alarmas por un POST a su «user server» (`/66/11`) que CONSUME una cola del
 * servidor: cada alarma se entrega una sola vez. Por eso:
 *  - Esta pantalla nunca llama a ese endpoint por su cuenta: todo pasa por un `AlarmSource` inyectado.
 *  - En pruebas y desarrollo se usa `createMemoryAlarmSource` (sin red) o `disabledAlarmSource`.
 *  - Por defecto la fuente real está APAGADA: solo se enciende con `VITE_ALARM_FEED=server` cuando exista en el BFF la
 *    ruta `POST /api/alarms/feed` (pendiente; ver README de la feature). El cliente no puede hacer el `/66/11` directo: no
 *    conoce el `jsession` ni la IP del user server (los guarda el BFF).
 *  - Si otra pantalla (Alarmas de `weizhi`) ya consume la cola, debe compartir la misma fuente: la cola se lee UNA vez.
 */
export interface AlarmBatch {
  alarms: RawAlarm[]
  /** > 0 = quedan más alarmas por leer ya mismo. */
  more: number
}

export interface AlarmSource {
  readonly kind: 'disabled' | 'server' | 'memory'
  poll(signal?: AbortSignal): Promise<AlarmBatch>
}

export const disabledAlarmSource: AlarmSource = { kind: 'disabled', poll: async () => ({ alarms: [], more: 0 }) }

/** Fuente real: consume la cola del servidor a través del BFF. SOLO se usa con `VITE_ALARM_FEED=server`. */
export function serverAlarmSource(): AlarmSource {
  return {
    kind: 'server',
    async poll(signal) {
      const raw = await request<{ alarmlist?: RawAlarm[]; more?: number }>('/api/alarms/feed', { method: 'POST', signal, timeoutMs: 30_000 })
      return { alarms: Array.isArray(raw?.alarmlist) ? raw.alarmlist : [], more: Number(raw?.more) || 0 }
    },
  }
}

/** Fuente en memoria para pruebas y `dev:mock`: entrega los lotes en orden y luego queda vacía. */
export function createMemoryAlarmSource(batches: AlarmBatch[] = []): AlarmSource & { push: (b: AlarmBatch) => void; polls: () => number } {
  const queue = [...batches]
  let polls = 0
  return {
    kind: 'memory',
    poll: async () => {
      polls += 1
      return queue.shift() ?? { alarms: [], more: 0 }
    },
    push: (b) => void queue.push(b),
    polls: () => polls,
  }
}

export function getAlarmSource(): AlarmSource {
  return import.meta.env.VITE_ALARM_FEED === 'server' ? serverAlarmSource() : disabledAlarmSource
}
