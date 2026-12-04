import { parseServerDate } from '../lib/dates'

type Raw = Record<string, unknown>
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : null
}
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
const p2 = (n: number) => String(n).padStart(2, '0')

export interface MediaFile {
  key: string
  devIdno: string
  chn: number
  chnMask: number
  year: number // 2 dígitos
  mon: number
  day: number
  /** segundos desde 00:00 del día de inicio */
  beg: number
  /** segundos desde 00:00 del día de inicio; >= 86400 cruza medianoche */
  end: number
  beginMs: number
  endMs: number
  /** 1 = alarma */
  type: number
  arm: number
  arm1: number
  arm2: number
  loc: number
  svr: number
  file: string
  len: number
  off: number
  res: number | null
  stream: number | null
  store: number | null
  label: string
  mediaType: number
  sourceId: string
  fileAttr: number
  isAlarm: boolean
}

/** Normaliza `files[]` de `/3/5` (forma inferida del análisis 18; tolerante a campos ausentes). */
export function normalizeMediaFiles(files: unknown, fileAttr: number): MediaFile[] {
  if (!Array.isArray(files)) return []
  const out: MediaFile[] = []
  files.forEach((item, i) => {
    if (!item || typeof item !== 'object') return
    const r = item as Raw
    const file = str(r.file)
    const year = num(r.year)
    const mon = num(r.mon)
    const day = num(r.day)
    const beg = num(r.beg)
    const end = num(r.end)
    if (!file || year === null || mon === null || day === null || beg === null || end === null) return
    const full = year < 100 ? 2000 + year : year
    const start = parseServerDate(`${full}-${p2(mon)}-${p2(day)} 00:00:00`)
    if (!start) return
    const beginMs = start.getTime() + beg * 1000
    const type = num(r.type) ?? 0
    out.push({
      key: `${str(r.devIdno)}|${str(r.loc)}|${file}|${beg}|${i}`,
      devIdno: str(r.devIdno),
      chn: num(r.chn) ?? 0,
      chnMask: num(r.chnMask) ?? 0,
      year: full - 2000,
      mon,
      day,
      beg,
      end,
      beginMs,
      endMs: beginMs + Math.max(0, end - beg) * 1000,
      type,
      arm: num(r.arm) ?? 0,
      arm1: num(r.arm1) ?? 0,
      arm2: num(r.arm2) ?? 0,
      loc: num(r.loc) ?? 2,
      svr: num(r.svr) ?? 0,
      file,
      len: num(r.len) ?? 0,
      off: num(r.off) ?? 0,
      res: num(r.res),
      stream: num(r.streamType ?? r.stream),
      store: num(r.store),
      label: str(r.label),
      mediaType: num(r.mediaType) ?? 0,
      sourceId: str(r.sourceID ?? r.sourceId),
      fileAttr,
      isAlarm: type === 1,
    })
  })
  return out.sort((a, b) => a.beginMs - b.beginMs || a.chn - b.chn)
}

export function durationSec(f: MediaFile): number {
  return Math.max(0, Math.round((f.endMs - f.beginMs) / 1000))
}
export const sizeMb = (bytes: number): string => (bytes / 1048576).toFixed(3).replace('.', ',')

export const CHANNEL_ALL = 98
/** Canales de un archivo según su máscara (bit n = canal n); 98 = todos. */
export function channelsOf(f: MediaFile): number[] {
  if (f.chn === CHANNEL_ALL || f.chnMask <= 0) return [f.chn]
  const out: number[] = []
  for (let b = 0; b < 32; b++) if (Math.floor(f.chnMask / 2 ** b) % 2 === 1) out.push(b)
  return out.length ? out : [f.chn]
}

/** Agrupa archivos por canal para la línea de tiempo (una fila por canal). */
export function groupByChannel(files: MediaFile[]): Map<number, MediaFile[]> {
  const map = new Map<number, MediaFile[]>()
  for (const f of files) for (const c of channelsOf(f)) (map.get(c) ?? map.set(c, []).get(c)!).push(f)
  return new Map([...map.entries()].sort((a, b) => a[0] - b[0]))
}

export interface TimelineBlock {
  file: MediaFile
  /** fracción 0..1 dentro de la ventana */
  left: number
  width: number
}

/** Bloques visibles de una fila dentro de la ventana [from, to] (ms). Recorta a la ventana. */
export function blocksInWindow(files: MediaFile[], fromMs: number, toMs: number): TimelineBlock[] {
  const span = toMs - fromMs
  if (span <= 0) return []
  const out: TimelineBlock[] = []
  for (const f of files) {
    const a = Math.max(f.beginMs, fromMs)
    const b = Math.min(f.endMs, toMs)
    if (b <= a) continue
    out.push({ file: f, left: (a - fromMs) / span, width: Math.max((b - a) / span, 0.002) })
  }
  return out
}

/** Archivo que cubre un instante y offset de reproducción (s desde el inicio del archivo), recortado al rango. */
export function fileAt(files: MediaFile[], ms: number): { file: MediaFile; offsetSec: number } | null {
  const f = files.find((x) => ms >= x.beginMs && ms < x.endMs)
  return f ? { file: f, offsetSec: Math.max(0, Math.min(durationSec(f), Math.floor((ms - f.beginMs) / 1000))) } : null
}

/** Reglas de qué acciones admite cada archivo (análisis 18, A.1). */
export interface FileCaps {
  play: boolean
  download: boolean
  segmentDownload: boolean
  remark: boolean
  remove: boolean
}
export function fileCaps(f: MediaFile, o: { isAdmin: boolean; canDelete: boolean }): FileCaps {
  const isVideo = f.fileAttr === 2
  return {
    play: isVideo,
    download: !(isVideo && f.stream === 1),
    segmentDownload: isVideo && f.loc === 1,
    remark: f.loc !== 1,
    remove: o.isAdmin && o.canDelete && f.loc !== 1,
  }
}

export const LOCATIONS: Array<{ id: 1 | 2 | 4; label: string }> = [
  { id: 1, label: 'Dispositivo (grabado en el equipo)' },
  { id: 2, label: 'Servidor de almacenamiento' },
  { id: 4, label: 'Servidor de descargas' },
]
export const FILE_TYPES: Array<{ id: 1 | 2 | 4 | 5; label: string }> = [
  { id: 2, label: 'Video' },
  { id: 5, label: 'Audio' },
  { id: 1, label: 'Fotos' },
  { id: 4, label: 'Registro (log)' },
]
export const locationLabel = (loc: number): string => LOCATIONS.find((l) => l.id === loc)?.label.split(' (')[0] ?? String(loc)

/** Alarmas de los archivos de dispositivo 808 (bit -> texto). */
export const ALARM_808: Array<{ bit: number; label: string }> = [
  { bit: 0, label: 'Botón de emergencia' },
  { bit: 1, label: 'Exceso de velocidad' },
  { bit: 2, label: 'Alarma baja' },
  { bit: 3, label: 'Nivel G excedido' },
  { bit: 4, label: 'Temperatura' },
  { bit: 5, label: 'Detección de movimiento' },
  { bit: 6, label: 'Corte de línea UPS' },
  { bit: 7, label: 'Vuelco o colisión' },
  { bit: 8, label: 'Conducción por fatiga' },
]
/** Máscara de bits (suma de 2^bit). */
export const armMask = (bits: number[]): number => bits.reduce((a, b) => a + 2 ** b, 0)
export function alarmText808(arm: number): string {
  return ALARM_808.filter((a) => Math.floor(arm / 2 ** a.bit) % 2 === 1).map((a) => a.label).join(', ')
}

/** Alarmas JT1078 grupo 1 más frecuentes (bit -> texto). Lista completa en el análisis 18. */
export const ALARM_1078: Array<{ bit: number; label: string }> = [
  { bit: 0, label: 'Emergencia' },
  { bit: 1, label: 'Exceso de velocidad' },
  { bit: 2, label: 'Conducción por fatiga' },
  { bit: 3, label: 'Comportamiento de conducción peligroso' },
  { bit: 11, label: 'Falla de la cámara' },
  { bit: 13, label: 'Advertencia por exceso de velocidad' },
  { bit: 14, label: 'Advertencia de conducción por fatiga' },
  { bit: 20, label: 'Entrada o salida de área' },
  { bit: 21, label: 'Entrada o salida de ruta' },
  { bit: 23, label: 'Desvío de ruta' },
  { bit: 29, label: 'Colisión' },
  { bit: 30, label: 'Advertencia de vuelco' },
]

export interface DownloadTask {
  /** id de la tarea (para borrarla). */
  id: number
  devIdno: string
  sequence: number
  status: number
  fileSize: number
  speed: number
  progress: number
  estimated: number
  label: string
  channel: number
  begin: string
  end: string
  path: string
}

export const TASK_STATUS: Record<number, string> = { 0: 'En pausa', 1: 'Cargando', 2: 'Cancelada', 3: 'Con error', 4: 'Terminada' }

export function normalizeDownloadTasks(infos: unknown): DownloadTask[] {
  if (!Array.isArray(infos)) return []
  return infos
    .filter((x): x is Raw => !!x && typeof x === 'object')
    .map((r) => ({
      id: num(r.id) ?? 0,
      devIdno: str(r.devIDNO ?? r.devIdno),
      sequence: num(r.sequence) ?? 0,
      status: num(r.taskStatus) ?? 0,
      fileSize: num(r.fileSize) ?? 0,
      speed: num(r.uploadSpeed) ?? 0,
      progress: Math.max(0, Math.min(100, num(r.uploadProgress) ?? 0)),
      estimated: num(r.estimateFileSize) ?? 0,
      label: str(r.label),
      channel: num(r.chnMask) ?? 0,
      begin: str(r.fileBegTime),
      end: str(r.fileEndTime),
      path: str(r.upLoadPath),
    }))
}
