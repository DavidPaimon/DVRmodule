import { isoDate, toServerParam } from '../../shared/lib/serverTime'
import type { DateRange } from '../../shared/ui/dateRange'
import type { VehicleSelection } from '../../shared/ui/vehicleSelection'
import type { FormParams } from './api'
import type { ReportView } from './types'

/** Parámetros del CMS a partir de los filtros (un solo lugar, también lo usa la exportación). */
export function buildParams(view: ReportView, range: DateRange, sel: VehicleSelection): FormParams {
  const ids = sel.ids.length ? sel.ids.join(',') : '*'
  const params: FormParams = {
    ...view.extra,
    json: encodeURIComponent(JSON.stringify({ [view.selectKey]: view.select === 'vehicle' ? ids : sel.companyId || '*' })),
    objectType: view.id,
    toMap: 2,
    hasGps: false,
    selCompanyId: sel.companyId,
    vehicleType: '',
  }
  if (view.select === 'vehicle') params.vehiIds = ids
  if (view.dates === 'month') {
    params.begintime = toServerParam(range.from, 'month')
    params.endtime = toServerParam(range.to, 'month')
    params.month = params.endtime
  } else if (view.dates !== 'none') {
    params.begintime = toServerParam(range.from, view.dates, 'start')
    // El CMS toma «hoy» como día en curso: para incluirlo pide hasta mañana (igual que la web original).
    let to = range.to
    if (view.dates === 'date' && to === isoDate(new Date())) to = isoDate(new Date(Date.now() + 86_400_000))
    params.endtime = toServerParam(to, view.dates, 'end')
  }
  return params
}
