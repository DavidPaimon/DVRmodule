import type { Row } from '../api'
import { str } from '../rules'

export function mediaOf(r: Row) {
  const video = Number(r.ft) === 1
  return {
    video,
    ref: { kind: video ? ('video' as const) : ('image' as const), path: str(r, 'fl') || undefined, offset: r.fo == null ? undefined : Number(r.fo), size: r.fs == null ? undefined : Number(r.fs), guid: str(r, 'guid') || undefined },
  }
}
