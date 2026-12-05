import type { FieldDef, ScreenDef, SectionDef } from '../engine/types'
import { opts } from './dsl'
import { APP_LABELS } from './appLabels'
import { APP_PARAMS, type AppParam } from './appParams.generated'

const G = 'aplicacion'
const S = 'StandardServerAction_'

const SOURCE_OPTIONS = opts(['0', 'NavInfo (Easy Weihang)'], ['1', 'Kay Rucker (versión nueva)'], ['2', 'Kay Rucker (versión antigua)'], ['4', 'Black Mark (4D Graphics)'])

const TEXT_KEYS = new Set(['DOMAIN', 'DayVehi', 'DayUser', 'TtsSendRoadSpeedLimitTemplate', 'TtsSendGpsSpeedLimitTemplate'])

function defaultHint(p: AppParam): string | undefined {
  const d = p.d.filter((x) => x !== null)
  if (d.length === 0 || p.t === 'CheckBox') return undefined
  return `Valor predeterminado: ${d.join(' a ')}.`
}

function toFields(p: AppParam): FieldDef[] {
  const label = APP_LABELS[p.k[0] as string] ?? p.l
  const help = defaultHint(p)
  if (p.k.length === 2) {
    const [lo, hi] = p.r
    const [k1, k2] = p.k as [string, string]
    return [
      { key: k1, label: `${label} (mínimo)`, type: 'number', min: lo?.[0] ?? undefined, max: lo?.[1] ?? undefined, default: p.d[0] ?? undefined, help, decimal: false },
      {
        key: k2,
        label: `${label} (máximo)`,
        type: 'number',
        min: hi?.[0] ?? undefined,
        max: hi?.[1] ?? undefined,
        default: p.d[1] ?? undefined,
        validate: (v, all) => (v !== '' && all[k1] !== '' && Number(all[k1]) > Number(v) ? 'El mínimo no puede ser mayor que el máximo.' : undefined),
      },
    ]
  }
  const key = p.k[0] as string
  const base = { key, label, help, default: (p.d[0] ?? undefined) as string | number | undefined }
  if (p.t === 'CheckBox') return [{ ...base, type: 'switch', default: p.d[0] === '1' || p.d[0] === 1 }]
  if (p.t === 'ComBobox') return [{ ...base, type: 'select', options: SOURCE_OPTIONS, required: true }]
  const [r] = p.r
  const textual = p.t === 'wdateInput' || TEXT_KEYS.has(key)
  return [{ ...base, type: textual ? 'text' : 'number', min: r?.[0] ?? undefined, max: r?.[1] ?? undefined, decimal: key === 'LiChengAddPercent', maxLength: textual ? (p.m ?? 255) : undefined }]
}

function screen(id: string, title: string, description: string, group: keyof typeof APP_PARAMS, root: string, save: string, keywords: string[]): ScreenDef {
  const fields = APP_PARAMS[group].flatMap(toFields)
  const section: SectionDef = {
    id,
    title: 'Parámetros',
    description: 'Cada parámetro corresponde a una clave del servidor de aplicación. Un valor mal puesto altera cómo se interpretan los datos de los equipos.',
    fields,
    save: { action: `${S}${save}`, confirm: 'Estos parámetros los lee el servidor de aplicación y afectan a todos los equipos. ¿Guardar?' },
  }
  return { kind: 'settings', id, group: G, title, description, keywords, load: { action: `${S}reportApplicationConfig`, root }, sections: [section] }
}

export const APLICACION: ScreenDef[] = [
  screen('red-dispositivos', 'Biblioteca de red de dispositivos', 'Cómo interpreta el servidor los datos que envían los equipos (LibMdvrNet).', 'deviceNetworkLibraryParam', 'libMdvrNetIni808Config', 'mergeLibMdvrNetIni808Config', ['gps', '808', 'protocolo', 'acc', 'estacionamiento']),
  screen('reglas-base', 'Parámetros base de reglas', 'Mapa de velocidades por vía, alarmas retrasadas y correos de alarma.', 'ruleBaseParam', 'ruleBaseParamConfig', 'mergeRuleBaseParamConfig', ['velocidad', 'via', 'alarma', 'correo']),
  screen('informes-estadisticos', 'Parámetros de informes estadísticos', 'Hora de cálculo, rangos válidos de GPS y umbrales de los informes diarios.', 'statisticalReportParam', 'statisticalReportConfig', 'mergeStatisticalReportParamConfig', ['estadisticas', 'kilometraje', 'gps', 'offline']),
]
