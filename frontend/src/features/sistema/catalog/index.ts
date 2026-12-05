import type { ScreenDef, ScreenGroup } from '../engine/types'
import { ALARMAS } from './alarmas'
import { APLICACION } from './aplicacion'
import { FUNCIONES } from './funciones'
import { MAPAS } from './mapas'
import { OTROS } from './otros'
import { PARAMETROS } from './parametros'
import { SERVIDORES } from './servidores'

export const GROUP_TITLES: Array<[id: string, title: string]> = [
  ['servidores', 'Servidores'],
  ['parametros', 'Parámetros de la plataforma'],
  ['aplicacion', 'Servidor de aplicación'],
  ['funciones', 'Funciones y menús'],
  ['informes', 'Informes'],
  ['seguridad', 'Seguridad'],
  ['alarmas', 'Alarmas'],
  ['seguridad-activa', 'Seguridad activa'],
  ['mapas', 'Mapas'],
  ['reglas-personalizadas', 'Reglas'],
  ['navegacion', 'Navegación e idioma'],
  ['usuarios', 'Usuarios y registros'],
  ['mantenimiento', 'Mantenimiento'],
]

export const ALL_SCREENS: ScreenDef[] = [...SERVIDORES, ...PARAMETROS, ...APLICACION, ...FUNCIONES, ...ALARMAS, ...MAPAS, ...OTROS]

export const GROUPS: ScreenGroup[] = GROUP_TITLES.map(([id, title]) => ({ id, title, screens: ALL_SCREENS.filter((s) => s.group === id) })).filter((g) => g.screens.length > 0)

export const screenById = (id: string | null | undefined): ScreenDef | undefined => ALL_SCREENS.find((s) => s.id === id)
