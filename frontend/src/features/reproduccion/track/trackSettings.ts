import { request } from '../../../shared/api/client'

/** Estilos de línea (settingPlus.js: `1_hex-ancho$3_hex[-ancho]$4_…$5_…`; 1 normal, 3 reenvío, 4 vacío, 5 con carga). */
export interface LineStyle { color: string; weight: number }
export interface TrackLineStyles { normal: LineStyle; resend: (LineStyle & { custom: boolean }); empty: (LineStyle & { custom: boolean }); heavy: (LineStyle & { custom: boolean }) }

export const DEFAULT_LINES: TrackLineStyles = {
  normal: { color: '2563eb', weight: 4 },
  resend: { color: 'f59e0b', weight: 3, custom: false },
  empty: { color: '16a34a', weight: 3, custom: false },
  heavy: { color: 'dc2626', weight: 3, custom: false },
}
/** Alarmas que se pueden marcar en el mapa (alarmManager `trackBackShowMap`). */
export const MAP_ALARMS: Array<{ id: string; label: string }> = [
  { id: '49', label: 'Conducción con fatiga' }, { id: '429', label: 'Aviso de fatiga' }, { id: '11', label: 'Exceso de velocidad' },
  { id: '428', label: 'Aviso de exceso de velocidad' }, { id: '211', label: 'Entrada o salida de zona' },
]

export interface TrackSettings {
  /** bit0 velocidad 0, bit1 lat/lng 0, bit2 sin posición, bit3 buscar fotos del servidor. */
  filterParam: number
  /** bit0 paradas, bit1 dirección, bit2 alarmas, bit3 fotos, bit4 velocidad y dirección. */
  showType: number
  parkTime: number
  showSummary: boolean
  alarmTypes: string[]
  lines: TrackLineStyles
}
export const DEFAULT_SETTINGS: TrackSettings = { filterParam: 0, showType: 3, parkTime: 0, showSummary: true, alarmTypes: [], lines: DEFAULT_LINES }

const hex = (s: string) => /^[0-9a-fA-F]{6}$/.test(s)
const clampW = (n: number) => (Number.isFinite(n) ? Math.min(10, Math.max(1, Math.round(n))) : 3)

/** Interpreta la cadena `lineStyle`; ignora piezas inválidas. */
export function parseLineStyle(v: unknown): TrackLineStyles {
  const out: TrackLineStyles = JSON.parse(JSON.stringify(DEFAULT_LINES))
  if (typeof v !== 'string' || !v) return out
  for (const part of v.split('$')) {
    const [t, rest] = part.split('_')
    if (!rest) continue
    const [c, w] = rest.split('-')
    const color = (c ?? '').replace('#', '')
    if (!hex(color)) continue
    const weight = w !== undefined ? clampW(Number(w)) : undefined
    if (t === '1') out.normal = { color, weight: weight ?? out.normal.weight }
    else if (t === '3') out.resend = { color, weight: weight ?? out.resend.weight, custom: weight !== undefined }
    else if (t === '4') out.empty = { color, weight: weight ?? out.empty.weight, custom: weight !== undefined }
    else if (t === '5') out.heavy = { color, weight: weight ?? out.heavy.weight, custom: weight !== undefined }
  }
  return out
}

export function serializeLineStyle(l: TrackLineStyles): string {
  const p = (t: number, s: LineStyle & { custom?: boolean }, always: boolean) => `${t}_${s.color}${always || s.custom ? `-${clampW(s.weight)}` : ''}`
  return [p(1, l.normal, true), p(3, l.resend, false), p(4, l.empty, false), p(5, l.heavy, false)].join('$')
}

export function parseSettings(raw: unknown): TrackSettings {
  let o: Record<string, unknown> = {}
  try { o = typeof raw === 'string' && raw ? (JSON.parse(raw) as Record<string, unknown>) : {} } catch { o = {} }
  const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== '' && v !== null && v !== undefined ? Number(v) : d)
  return {
    filterParam: n(o.filterParam, 0) & 15,
    showType: o.showType === undefined ? DEFAULT_SETTINGS.showType : n(o.showType, 3) & 31,
    parkTime: Math.max(0, n(o.parkTime, 0)),
    showSummary: o.showTrackSummary === undefined ? true : Number(o.showTrackSummary) === 1,
    alarmTypes: typeof o.alarmTypes === 'string' ? o.alarmTypes.split(',').filter((x) => /^\d+$/.test(x)) : [],
    lines: parseLineStyle(o.lineStyle),
  }
}

export function serializeSettings(s: TrackSettings): string {
  return JSON.stringify({ filterParam: s.filterParam, showType: s.showType, parkTime: String(s.parkTime), showTrackSummary: s.showSummary ? 1 : 0, alarmTypes: s.alarmTypes.join(','), lineStyle: serializeLineStyle(s.lines) })
}

/** Validación de «Más ajustes»: con alarmas en el mapa hay que elegir al menos un tipo. */
export function validateSettings(s: TrackSettings): string | null {
  if (((s.showType >> 2) & 1) === 1 && s.alarmTypes.length === 0) return 'Elige al menos un tipo de alarma para mostrarlas en el mapa.'
  return null
}

const KEY = 'dvr.track.settings'
const TYPE = 'trackBackStyle'
interface ParamList { result?: number; infos?: Array<{ dataType?: string; dataCode?: string; dataValue?: string }> }

/** Carga los ajustes del usuario (`/user/system/param/list`); si el servicio no responde usa la copia local. */
export async function loadSettings(signal?: AbortSignal): Promise<TrackSettings> {
  try {
    const r = await request<ParamList>('/api/rest/user/system/param/list', { method: 'POST', body: {}, signal })
    const hit = r?.infos?.find((i) => i.dataType === TYPE && i.dataCode === TYPE)
    if (hit?.dataValue) { try { localStorage.setItem(KEY, hit.dataValue) } catch { /* sin almacenamiento */ } return parseSettings(hit.dataValue) }
  } catch { /* se usa la copia local */ }
  try { return parseSettings(localStorage.getItem(KEY)) } catch { return DEFAULT_SETTINGS }
}

/** Guarda en el servidor (`/user/system/param/merge`); la copia local se conserva aunque el servidor falle. */
export async function saveSettings(s: TrackSettings): Promise<{ remote: boolean }> {
  const value = serializeSettings(s)
  try { localStorage.setItem(KEY, value) } catch { /* sin almacenamiento */ }
  try {
    const r = await request<{ result?: number }>('/api/rest/user/system/param/merge', { method: 'POST', query: { dataType: TYPE, dataCode: TYPE, dataValue: value }, body: {} })
    return { remote: r?.result === undefined || r.result === 0 }
  } catch { return { remote: false } }
}
