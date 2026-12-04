import { describe, expect, it } from 'vitest'
import { actionPath } from './cmsPost'

describe('actionPath', () => {
  it('manda a /report/ las acciones de reporte y el resto a la pasarela', () => {
    expect(actionPath('StandardTrackAction_query')).toBe('/api/rest/report/StandardTrackAction_query.action')
    expect(actionPath('StandardReportAlarmSuBiao_zipdownload')).toBe('/api/rest/report/StandardReportAlarmSuBiao_zipdownload.action')
    expect(actionPath('StandardPositionAction_statusEx')).toBe('/api/cms/StandardPositionAction_statusEx')
  })
})
