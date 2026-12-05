export interface CtrlOption {
  id: number
  label: string
  effect: string
  /** Acción difícil de revertir o que interrumpe el servicio. */
  danger?: boolean
  /** `vehicleControlType` del CMS: 1 control del vehículo, 2 comandos de grabación (`vehicleControl.js`). */
  group?: 'control' | 'recording'
}

/**
 * Tipos de control de `vehicleControl.js` (espejo autenticado). En el CMS la lista depende de las capacidades del equipo
 * (`isOilControlSupport`, `isElecControlSupport`, fabricante, protocolo 808); aquí no se conocen, así que se ofrecen
 * todos y el equipo responde 45 si no lo admite.
 */
export const CTRL_OPTIONS: CtrlOption[] = [
  { id: 1, label: 'Cortar combustible', effect: 'Corta el suministro de combustible del vehículo.', danger: true },
  { id: 2, label: 'Restablecer combustible', effect: 'Restablece el suministro de combustible.' },
  { id: 3, label: 'Apagar alimentación eléctrica', effect: 'Apaga la alimentación eléctrica del vehículo.', danger: true },
  { id: 4, label: 'Encender alimentación eléctrica', effect: 'Enciende la alimentación eléctrica del vehículo.' },
  { id: 5, label: 'Reiniciar equipo', effect: 'Reinicia el equipo: pierde conexión unos minutos.', danger: true },
  { id: 6, label: 'Restaurar configuración de fábrica', effect: 'Borra la configuración del equipo y la deja como de fábrica.', danger: true },
  { id: 7, label: 'Poner a dormir', effect: 'Pone el equipo en modo dormir.' },
  { id: 8, label: 'Despertar equipo', effect: 'Despierta el equipo del modo dormir.' },
  { id: 9, label: 'Iniciar grabación', effect: 'Inicia la grabación de video en el canal elegido.', group: 'recording' },
  { id: 10, label: 'Detener grabación', effect: 'Detiene la grabación de video en el canal elegido.', danger: true, group: 'recording' },
  { id: 14, label: 'Formatear disco', effect: 'Borra TODO el contenido del disco elegido. No se puede deshacer.', danger: true },
  { id: 15, label: 'Limpiar kilometraje', effect: 'Pone en cero el kilometraje acumulado del equipo.', danger: true },
  { id: 18, label: 'Limpiar alarma', effect: 'Limpia la alarma activa del equipo.' },
  { id: 20, label: 'Iniciar grabación de sonido', effect: 'Inicia la grabación de sonido.', group: 'recording' },
  { id: 21, label: 'Detener grabación de sonido', effect: 'Detiene la grabación de sonido.', group: 'recording' },
]

/**
 * Valor de `CtrlType`: 9/10 llevan en los 16 bits altos la SUMA de los índices de canal marcados (no una máscara de bits:
 * CH1+CH2 = 0+1 = 1; es lo que hace el CMS real y lo que el servidor espera) y 14 el disco (0|1).
 */
export function ctrlTypeValue(id: number, extra: number | number[]): number {
  if (id !== 9 && id !== 10 && id !== 14) return id
  const sum = Array.isArray(extra) ? extra.reduce((a, b) => a + b, 0) : extra
  return (sum << 16) + id
}

export { TTS_MAX } from './api/tts'
/** Bits de `Flag` (análisis 14, 7.5): urgencia 1, pantalla del terminal 4, voz (TTS) 8, pantalla de publicidad 16. */
export const TTS_TYPES = [
  { bit: 8, label: 'Voz (TTS)' },
  { bit: 4, label: 'Pantalla del terminal' },
  { bit: 1, label: 'Urgente' },
  { bit: 16, label: 'Pantalla de publicidad' },
] as const

export const LAYOUTS = [1, 4, 9, 16] as const
export type Layout = (typeof LAYOUTS)[number]

/** Opciones de cada pantalla del CMS: `control` (tipo 1) y `recording` (tipo 2: 9, 10, 20, 21). 9 y 10 también salen en control (equipos EST). */
export const ctrlOptionsFor = (group: 'control' | 'recording'): CtrlOption[] =>
  CTRL_OPTIONS.filter((o) => (group === 'recording' ? o.group === 'recording' : o.id !== 20 && o.id !== 21))

/** `CtrlType 19` (`TTX_CTRL_TYPE_SWITCH_CAM`, cambiar cámara) existe en el código del CMS pero su opción está comentada: no se ofrece. 16 y 17 no aparecen. */
export const CTRL_SWITCH_CAM = 19
