import { actionPath, cmsPost } from '../../../shared/api/cmsPost'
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
      filterGps: q.mode === 'normal' && q.filterGps ? q.filterGps : undefined,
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
  return fetchBlob(`${actionPath('StandardTrackAction_gpstrackExcel')}?${qs}`, { method: 'POST', signal })
}

export interface ViolationInput {
  vehicleId: number
  /** Hora de la infracción, texto del servidor `yyyy-MM-dd HH:mm:ss`. */
  time: string
  /** 1 = sin datos de posición, 2 = recorrido sospechoso, 3 = operación sin conexión, 5 = exceso de velocidad. */
  violations: number[]
  overSpeedTimes?: number
  /** 1 enviar y subir, 2 solo guardar. */
  upload: 1 | 2
}

/** ESCRIBE: informe de infracción (HuanQiIllegalReport.js, `json=` con los campos). Confirmar antes. */
export async function saveViolation(v: ViolationInput): Promise<void> {
  const data = { type: v.upload, vehiId: v.vehicleId, chnNumber: 0, time: v.time, violations: v.violations.join(','), ...(v.violations.includes(5) ? { overSpeedTimes: String(v.overSpeedTimes ?? '') } : {}) }
  const r = await cmsPost<{ result?: number }>('StandardHuanQiViolationRecordAction_saveViolationRecord', { json: JSON.stringify(data) })
  if (r?.result !== undefined && r.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(r.result))
}
