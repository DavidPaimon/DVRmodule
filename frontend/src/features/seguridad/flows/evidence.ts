import { ACTIONS, assertOk, callCms, type CmsEnvelope, type Row } from '../api'
import { str } from '../rules'

export interface MediaItem {
  fl?: string
  fo?: number
  fs?: number
  fn?: string
  ft?: number
  chn?: number
  fb?: number
}

export interface Evidence extends CmsEnvelope {
  images?: MediaItem[]
  vedios?: MediaItem[]
  bins?: MediaItem[]
  infos?: Record<string, unknown>
  gpsValue?: { mapJingDu?: number; mapWeiDu?: number }
}

export async function loadEvidence(row: Row, signal?: AbortSignal): Promise<Evidence> {
  return assertOk(
    await callCms<Evidence>(
      ACTIONS.alarmEvidence,
      { guid: str(row, 'guid'), begintime: str(row, 'bTimeStr'), alarmType: str(row, 'armType'), toMap: 2, language: 'es' },
      { post: true, signal },
    ),
  )
}

