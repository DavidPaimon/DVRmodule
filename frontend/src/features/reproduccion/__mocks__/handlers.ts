import { http, HttpResponse } from 'msw'

const p2 = (n: number) => String(n).padStart(2, '0')

/** Puntos de ejemplo: `n` puntos cada 10 s desde `start` (ms), con una parada en el medio. */
export function mockTrackInfos(n: number, start: number, offset = 0) {
  return Array.from({ length: n }, (_, i) => {
    const k = offset + i
    const d = new Date(start + k * 10_000)
    const stopped = k >= 20 && k < 30
    return {
      id: 'DEV001',
      gt: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`,
      lat: Math.round((4.6 + k * 0.0005) * 1e6),
      lng: Math.round((-74.1 + k * 0.0005) * 1e6),
      mlat: 4.6 + k * 0.0005,
      mlng: -74.1 + k * 0.0005,
      sp: stopped ? 0 : 400 + (k % 5) * 100,
      lcVal: k * 100,
      lcValGps: k * 100,
      ps: `Calle ${k}`,
      alarmType: k === 5 ? '11' : '',
    }
  })
}

export interface ReproduccionMockOptions {
  trackPoints?: number
  files?: unknown[]
  onDelete?: (url: URL) => void
  evidence?: unknown[]
}

/** Handlers MSW de Reproducción: pasarela CMS (/report), proxy de medios, gw (C++) y rutas nuevas del BFF. */
export function reproduccionHandlers(o: ReproduccionMockOptions = {}) {
  const total = o.trackPoints ?? 1200
  const start = new Date(2026, 0, 10, 8, 0, 0).getTime()
  return [
    http.post('/api/rest/user/system/param/list', () => HttpResponse.json({ result: 0, infos: [] })),
    http.post('/api/rest/user/system/param/merge', () => HttpResponse.json({ result: 0 })),
    http.post('/api/rest/report/StandardTrackAction_query.action', ({ request }) => {
      const q = new URL(request.url).searchParams
      const page = Number(q.get('currentPage') ?? 1)
      const per = Number(q.get('pageRecords') ?? 500)
      const from = (page - 1) * per
      const n = Math.max(0, Math.min(per, total - from))
      return HttpResponse.json({ result: 0, cacheKey: 'K1', pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(total / per)) }, infos: mockTrackInfos(n, start, from) })
    }),
    http.post('/api/rest/report/StandardVideoTrackAction_listMonthValidMediaDays.action', () => HttpResponse.json({ result: 0, infos: { trackGps: 0b1010, storageRecord: 0b110 }, mapDailyRun: {} })),
    http.get('/api/media/files', () =>
      HttpResponse.json({
        result: 0,
        files: o.files ?? [
          { devIdno: 'DEV001', chn: 0, year: 26, mon: 1, day: 10, beg: 28800, end: 29400, type: 0, loc: 2, svr: 1, file: '/rec/a.mp4', len: 5_242_880, off: 0, streamType: 0 },
          { devIdno: 'DEV001', chn: 1, year: 26, mon: 1, day: 10, beg: 30000, end: 30300, type: 1, arm: 2, loc: 2, svr: 1, file: '/rec/b.mp4', len: 2_097_152, off: 0, streamType: 0 },
        ],
      }),
    ),
    http.get('/api/media/download', () => new HttpResponse(new Uint8Array(1024), { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '1024' } })),
    http.get('/api/gw/storage/3/64', ({ request }) => {
      o.onDelete?.(new URL(request.url))
      return HttpResponse.json({ result: 0 })
    }),
    http.post('/api/gw/gateway/2/132', () => HttpResponse.json({ result: 0, Flag: 0b11 })),
    http.post('/api/gw/gateway/2/85', () => HttpResponse.json({ result: 0 })),
    http.post('/api/cms/StandardVideoTrackAction_queryDownLoadReplayEx', () =>
      HttpResponse.json({ result: 0, infos: [{ id: 3, devIDNO: 'DEV001', sequence: 7, taskStatus: 1, uploadProgress: 40, estimateFileSize: 4_194_304, label: 'Tramo prueba' }] }),
    ),
    http.post('/api/cms/StandardVideoTrackAction_addDownloadTask', () => HttpResponse.json({ result: 0 })),
    http.post('/api/cms/StandardReportMediaAction_updateMediaRemark', () => HttpResponse.json({ result: 0, isOk: true })),
    http.post('/api/rest/report/StandardReportAlarmSuBiao_detail.action', () =>
      HttpResponse.json({
        result: 0,
        pagination: { currentPage: 1, totalPages: 1, totalRecords: 1, pageRecords: 15 },
        infos: o.evidence ?? [{ guid: 'g1', armType: 512, armTypeStr: 'Fatiga', bTimeStr: '2026-01-10 09:00:00', eTimeStr: '2026-01-10 09:00:20', vehiIdno: 'ABC123', devIdno: 'DEV001', companyName: 'Flota', driverInfo: '', imgInfo: 1, startSpeed: 650, startStatus1: 1, handleStatus: 0 }],
      }),
    ),
    http.post('/api/cms/StandardVideoTrackAction_downloadTasklist', () =>
      HttpResponse.json({ result: 0, pagination: { currentPage: 1, totalPages: 1, totalRecords: 1 }, infos: [{ id: 9, did: 'DEV001', stu: 4, lab: 'Tarea', vtp: 0, dtp: 2, chn: 1, len: 2097152, dph: '/rec/z.mp4', fbtm: 1768032000000, fetm: 1768032300000, fbtmStr: '2026-01-10 08:00:00', fetmStr: '2026-01-10 08:05:00' }] }),
    ),
    http.post('/api/cms/StandardVideoTrackAction_getVideoTag', () => HttpResponse.json({ result: 0, label: 'Etiqueta actual' })),
    http.post('/api/cms/StandardVideoTrackAction_setVideoTag', () => HttpResponse.json({ result: 0 })),
    http.post('/api/gw/user/2/124', () => HttpResponse.json({ result: 0 })),
    http.post('/api/cms/StandardReportTicketHandleAction_judgmentTicketExist', () => HttpResponse.json({ result: 0 })),
    http.post('/api/cms/StandardReportTicketHandleAction_generateTicket', () => HttpResponse.json({ result: 0 })),
    http.post('/api/cms/StandardApiAction_queryAlarmDetail', () => HttpResponse.json({ result: 0, alarms: o.evidence ?? [{ guid: 'g1', did: 'DEV001', vid: 'ABC123', atp: 49, atpStr: 'Fatiga', stm: new Date(2026, 0, 10, 9).getTime(), ss1: 1, ssp: 650, img: 1 }] })),
    http.post('/api/cms/StandardApiAction_alarmEvidence', () =>
      HttpResponse.json({ result: 0, infos: { vn: 'ABC123', tp: '49', dtStr: '2026-01-10 09:00:00', sp: 650, cn: 'Flota', lc: 'Calle 1', dn: 'Juan', im: 1, rec: 77 }, gpsValue: { mapJingDu: -74.1, mapWeiDu: 4.6 }, images: [{ url: '/api/media/alarm-image?path=a&length=1&offset=0&name=x.jpg' }], vedios: [] }),
    ),
  ]
}
