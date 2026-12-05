/**
 * Rutas que en CMSV6 el navegador llama DIRECTO a los servidores C++ (gateway/almacenamiento/usuario) y que el
 * proxy `/api/media/*` no expone a propósito (docs/media-proxy.md, "No expuesto"). Se llaman con el helper `gw()` (/api/gw/{target}/{grupo}/{código}); en pruebas y `dev:mock`
 * responden los handlers MSW de `__mocks__`. Nunca se llama al CMS real.
 *
 * Rutas gw usadas: storage/3/64 (borrar), gateway/2/132 (días del equipo), gateway/2/85 (control FTP).
 */
import { gw } from '../../../shared/api/gw'
import { ApiError } from '../../../shared/api/ApiError'
import type { MediaFile } from '../video/files'
import { normalizeMonthDays, type MonthDays } from '../track/normalize'

interface ResultBody { result?: number; Flag?: number }

function check(r: ResultBody | undefined, message: string): void {
  if (r && typeof r.result === 'number' && r.result !== 0) throw new ApiError(422, 'cms_error', message, { cmsResult: r.result })
}

/** BORRA un archivo del servidor (solo admin + `enableMediaDel`, loc != 1). Confirmar SIEMPRE antes de llamar. */
export async function deleteMediaFile(f: MediaFile): Promise<void> {
  const r = await gw<ResultBody>('storage', 3, 64, {
    DevIDNO: f.devIdno, FILELOC: f.loc, FILESVR: f.svr, YEAR: f.year, MON: f.mon, DAY: f.day, FILEBEG: f.beg, FILEPATH: f.file, FOFFSET: f.off, FLENGTH: f.len,
  })
  check(r, 'El servidor no pudo borrar el archivo.')
}

/** Días con grabación en el propio dispositivo (loc 1). */
export async function fetchDeviceMonthDays(devIdno: string, year2: number, mon: number, audio: boolean): Promise<MonthDays> {
  const r = await gw<ResultBody>('gateway', 2, 132, { DevIDNO: devIdno }, { YEAR: year2, MONTH: mon, METY: audio ? 1 : 0 })
  check(r, 'El equipo no devolvió el calendario.')
  const mon2 = String(mon).padStart(2, '0')
  return normalizeMonthDays({ infos: { trackGps: r?.Flag ?? 0 } }, `${2000 + year2}-${mon2}`)
}

export type FtpAction = 'pause' | 'resume' | 'cancel'
/** COMANDO a dispositivo: pausar, reanudar o cancelar la subida FTP (cancelar = TASKTYPE 2, por confirmar). Confirmar antes. */
export async function controlFtpTask(devIdno: string, sequence: number, action: FtpAction): Promise<void> {
  const r = await gw<ResultBody>('gateway', 2, 85, { DevIDNO: devIdno, SEQUENCE: sequence, TASKTYPE: action === 'resume' ? 1 : action === 'pause' ? 0 : 2 }, {})
  check(r, 'El equipo no aceptó la orden.')
}

export interface FtpTaskInput {
  devIdno: string
  chn: number
  begin: Date
  end: Date
  arm1: number
  arm2: number
  res: number
  stream: number
  store: number
  /** Suma: 1 WiFi, 2 cable, 4 móvil. */
  netMask: number
}

const secOfDay = (d: Date) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()

/** Parámetros de `2/85` TASKTYPE 3 (selectVideoDownload.js). Se exporta para probarlos sin red. */
export function ftpTaskParams(t: FtpTaskInput): Record<string, number | string> {
  return {
    DevIDNO: t.devIdno, TASKTYPE: 3, CHN: t.chn,
    BEGYEAR: t.begin.getFullYear(), BEGMON: t.begin.getMonth() + 1, BEGDAY: t.begin.getDate(), BEGSEC: secOfDay(t.begin),
    ENDYEAR: t.end.getFullYear(), ENDMON: t.end.getMonth() + 1, ENDDAY: t.end.getDate(), ENDSEC: secOfDay(t.end),
    ARM1: t.arm1, ARM2: t.arm2, RES: t.res, STREAM: t.stream, STORE: t.store, NETMASK: t.netMask, WMFLAG: 0,
  }
}

/** COMANDO a dispositivo: pide que el equipo suba por FTP el tramo. Devuelve el `SEQUENCE` de la tarea. Confirmar antes. */
export async function createFtpTask(t: FtpTaskInput): Promise<number> {
  const r = await gw<ResultBody & { SEQUENCE?: number }>('gateway', 2, 85, ftpTaskParams(t), {})
  if (r && typeof r.result === 'number' && r.result !== 0) {
    throw new ApiError(422, 'cms_error', r.result === 8 ? 'Los parámetros de la tarea no son válidos.' : r.result === 3 ? 'El equipo no respondió a la orden. Revisa que esté en línea.' : 'El equipo no aceptó la tarea.', { cmsResult: r.result })
  }
  return Number(r?.SEQUENCE ?? 0)
}
