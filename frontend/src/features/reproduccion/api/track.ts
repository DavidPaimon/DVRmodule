import { cmsPost } from '../../../shared/api/cmsPost'
import { ApiError } from '../../../shared/api/ApiError'
import { toServerString } from '../lib/dates'
import { fetchBlob } from '../lib/download'
import { cmsResultMessage } from './errors'
import { normalizeMonthDays, normalizeTrackResponse, type MonthDays, type TrackPageResult } from '../track/normalize'
import type { TrackQuery } from '../track/types'

export const PAGE_RECORDS = 500

/**
 * Una página de `StandardTrackAction_query` (acción web del CMS vía BFF, POST). Las páginas se piden en secuencia
 * repitiendo `cacheKey`. `vehiIdno` es el id numérico del vehículo (no la placa).
 */
export async function queryTrackPage(q: TrackQuery, page: number, cacheKey: string, startIndex: number, signal?: AbortSignal): Promise<TrackPageResult> {
  const raw = await cmsPost<unknown>(
    'StandardTrackAction_query',
    {
      pageRecords: PAGE_RECORDS,
      currentPage: page,
      lbShowInvalid: q.showInvalid,
      cacheKey: cacheKey || undefined,
      vehiIdno: q.vehicleId,
      devIdno: q.devIdno,
      begintime: toServerString(q.begin),
      endtime: toServerString(q.end),
      parkTime: q.parkTimeSec,
      distance: q.distanceKm,
      trackType: q.mode === 'safety' ? 2 : 1,
      requestType: q.mode === 'safety' ? 1 : 2,
      gps: false,
      toMap: 10,
    },
    { signal, timeoutMs: 90_000 },
  )
  const res = normalizeTrackResponse(raw, startIndex)
  if (res.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res.result, res.message), { cmsResult: res.result })
  return res
}

/** Días del mes con datos de recorrido (`month` = 'YYYY-MM'; `plate` = idno/placa, no el id numérico). */
export async function fetchTrackMonthDays(plate: string, month: string, signal?: AbortSignal): Promise<MonthDays> {
  const raw = await cmsPost<unknown>('StandardVideoTrackAction_listMonthValidMediaDays', { vehiIdno: plate, month }, { signal })
  return normalizeMonthDays(raw, month)
}

export interface ExportRequest {
  q: TrackQuery
  cacheKey: string
  tableType: number | string
  exportType: 1 | 3
  filter?: { fType: number; fMin: number; fMax: number }
}

/** Excel (1) o PDF (3) generado por el servidor; descarga por fetch + blob. Requiere `cacheKey` vigente. */
export function exportTrackServer(r: ExportRequest, signal?: AbortSignal): Promise<Blob> {
  const qs = new URLSearchParams()
  const put = (k: string, v: string | number | boolean | undefined) => v !== undefined && qs.set(k, String(v))
  put('begintime', toServerString(r.q.begin)); put('endtime', toServerString(r.q.end)); put('parktime', r.q.parkTimeSec); put('toMap', 10)
  put('exportType', r.exportType); put('distance', r.q.distanceKm); put('vehiIdnosEx_', r.q.vehicleId); put('vehiIdnos', r.q.plate)
  put('devIdno', r.q.devIdno || undefined); put('requestType', r.q.mode === 'safety' ? 1 : undefined); put('headMore', 1); put('gps', false)
  put('tableType', r.tableType); put('fType', r.filter?.fType); put('fMin', r.filter?.fMin); put('fMax', r.filter?.fMax); put('valid', r.q.showInvalid); put('cacheKey', r.cacheKey)
  return fetchBlob(`/api/cms/StandardTrackAction_gpstrackExcel?${qs}`, { method: 'POST', signal })
}
