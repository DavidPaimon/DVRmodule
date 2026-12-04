export interface CtrlOption {
  id: number
  label: string
  effect: string
  /** Acción difícil de revertir o que interrumpe el servicio. */
  danger?: boolean
}

/** Tipos de control de `vehicleControl.html` (análisis 14, 7.2). No todos los equipos admiten todos: el equipo responde 45. */
export const CTRL_OPTIONS: CtrlOption[] = [
  { id: 1, label: 'Cortar combustible', effect: 'Corta el suministro de combustible del vehículo.', danger: true },
  { id: 2, label: 'Restablecer combustible', effect: 'Restablece el suministro de combustible.' },
  { id: 3, label: 'Apagar alimentación eléctrica', effect: 'Apaga la alimentación eléctrica del vehículo.', danger: true },
  { id: 4, label: 'Encender alimentación eléctrica', effect: 'Enciende la alimentación eléctrica del vehículo.' },
  { id: 5, label: 'Reiniciar equipo', effect: 'Reinicia el equipo: pierde conexión unos minutos.', danger: true },
  { id: 6, label: 'Restaurar configuración de fábrica', effect: 'Borra la configuración del equipo y la deja como de fábrica.', danger: true },
  { id: 7, label: 'Poner a dormir', effect: 'Pone el equipo en modo dormir.' },
  { id: 8, label: 'Despertar equipo', effect: 'Despierta el equipo del modo dormir.' },
  { id: 9, label: 'Iniciar grabación', effect: 'Inicia la grabación de video en el canal elegido.' },
  { id: 10, label: 'Detener grabación', effect: 'Detiene la grabación de video en el canal elegido.', danger: true },
  { id: 14, label: 'Formatear disco', effect: 'Borra TODO el contenido del disco elegido. No se puede deshacer.', danger: true },
  { id: 15, label: 'Limpiar kilometraje', effect: 'Pone en cero el kilometraje acumulado del equipo.', danger: true },
  { id: 18, label: 'Limpiar alarma', effect: 'Limpia la alarma activa del equipo.' },
  { id: 20, label: 'Iniciar grabación de sonido', effect: 'Inicia la grabación de sonido.' },
  { id: 21, label: 'Detener grabación de sonido', effect: 'Detiene la grabación de sonido.' },
]

/** Valor de `CtrlType`: 9/10 llevan el canal y 14 el disco en los 16 bits altos (análisis 14, 7.2). */
export function ctrlTypeValue(id: number, extra: number): number {
  return id === 9 || id === 10 || id === 14 ? (extra << 16) + id : id
}

export const TTS_MAX = 240
/** Bits de `Flag` (análisis 14, 7.5): urgencia 1, pantalla del terminal 4, voz (TTS) 8, pantalla de publicidad 16. */
export const TTS_TYPES = [
  { bit: 8, label: 'Voz (TTS)' },
  { bit: 4, label: 'Pantalla del terminal' },
  { bit: 1, label: 'Urgente' },
  { bit: 16, label: 'Pantalla de publicidad' },
] as const

export const LAYOUTS = [1, 4, 9, 16] as const
export type Layout = (typeof LAYOUTS)[number]
