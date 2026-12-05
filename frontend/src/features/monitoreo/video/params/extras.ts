import { MULTIS_808, MULTIS_905, SELECTS_808, SELECTS_905 } from './real.generated'
import type { ParamField, ParamTab } from './types'

/**
 * Completa el catálogo generado desde el documento con lo REAL del código del CMS (espejo autenticado):
 * opciones de los selects que quedaban vacíos, opción «Personalizar…» y campos de varias casillas (máscaras de bits).
 */
const CUSTOM_RANGE = { min: 100, max: 127 }
/** Selects con «Personalizar…» (valor propio 100-127 en vez de una opción), por clave de vehi_data. */
const CUSTOM_KEYS = new Set(['P117.P1', 'P117.P6', 'P117.P2', 'P117.P7'])

/** Etiquetas de los campos de varias casillas (el CMS no las trae en el JS: salen de la pantalla). */
const MULTI_LABELS: Record<string, string> = {
  '80': 'Máscara de alarmas (no reportar)',
  '81': 'Alarmas que envían SMS',
  '82': 'Alarmas que toman foto',
  '83': 'Alarmas con foto guardada',
  '84': 'Alarmas clave',
  '122': 'Máscara de alarmas de video',
  '144': 'Modo de posicionamiento GNSS',
  'P117.P11': 'Superposición de subtítulos OSD',
  'P124.P1': 'Modos de despertar',
  'P124.P2': 'Alarmas que despiertan el equipo',
  'P124.P3': 'Días de despertar programado',
  'P124.P4': 'Horarios de despertar personalizados',
  '117': 'Estrategia de almacenamiento de fotos',
  '118': 'Estrategia de envío de fotos',
  '201': 'Bloqueo de video por alarmas especiales',
}
/** Compuestos (`100`/`101` y fotos por tiempo/distancia) se arman con varias claves; no se exponen como máscara simple. */
const SKIP_MULTI = new Set(['100', '101'])

export function enrichCatalog(protocol: '808' | '905', tabs: ParamTab[]): ParamTab[] {
  const selects = protocol === '808' ? SELECTS_808 : SELECTS_905
  const multis = protocol === '808' ? MULTIS_808 : MULTIS_905
  const fix = (f: ParamField): ParamField => {
    const real = selects[f.key]
    if (f.kind !== 'select' || f.options || !real) return f
    const custom = CUSTOM_KEYS.has(f.key)
    const options = real.options.filter((o) => !custom || !/^personaliz/i.test(o.label))
    return { ...f, options, ...(custom ? { custom: CUSTOM_RANGE } : {}) }
  }
  const out = tabs.map((t) => ({ ...t, groups: t.groups.map((g) => ({ ...g, fields: g.fields.map(fix) })) }))
  const fields: ParamField[] = Object.entries(multis)
    .filter(([k]) => !SKIP_MULTI.has(k) && MULTI_LABELS[k])
    .map(([key, m]) => ({ id: m.id, label: MULTI_LABELS[key]!, key, kind: 'multi' as const, bits: m.bits }))
  if (fields.length) out.push({ index: 99, title: 'Máscaras y opciones múltiples', groups: [{ id: 'multi', title: 'Cada casilla marcada activa un bit del parámetro', fields }] })
  return out
}

export const bitsToMask = (checked: ReadonlySet<number>): number => [...checked].reduce((a, i) => a | (1 << i), 0) >>> 0
export const maskToBits = (mask: number, count: number): Set<number> => new Set(Array.from({ length: count }, (_, i) => i).filter((i) => ((mask >>> i) & 1) === 1))
