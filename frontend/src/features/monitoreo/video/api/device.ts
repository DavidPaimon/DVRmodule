import { request } from '../../../../shared/api/client'
import { gw } from '../../../../shared/api/gw'
import { md5 } from '../../../cuenta/md5'
import type { ParamValues } from '../params/values'

/*
 * Comandos al dispositivo, aislados aquí. Todos van por la pasarela C++ del BFF `/api/gw/{servidor}/{grupo}/{código}`
 * (análisis 14, sección 7.1). Respuesta común: `{result:0}`; no 0 = error del servidor C++.
 */
type Res = { result?: number } | undefined

export const PTZ = {
  left: 0, right: 1, up: 2, down: 3, upLeft: 4, upRight: 5, downLeft: 6, downRight: 7,
  zoomOut: 8, zoomIn: 9, irisClose: 10, irisOpen: 11, focusNear: 12, focusFar: 13,
  lightOn: 14, lightOff: 15, wiperOn: 16, wiperOff: 17, cruise: 18, stop: 19, presetCall: 21, presetSet: 22, presetDelete: 23,
} as const

export interface PtzCommand {
  devIdno: string
  /** Índice de canal desde 0. */
  chn: number
  command: number
  /** 0-255. */
  speed: number
  /** Número de preset (solo 21-23). */
  param?: number
}

/** PTZ: `POST gateway /2/9?DevIDNO&Chn&Command&Speed&Param` sin cuerpo (se envía `{}`). */
export const sendPtz = ({ devIdno, chn, command, speed, param }: PtzCommand) =>
  gw<Res>('gateway', 2, 9, { DevIDNO: devIdno, Chn: chn, Command: command, Speed: speed, Param: param ?? 0 }, {})

export interface VideoColor {
  brightness: number
  contrast: number
  hue: number
  saturation: number
  exposure: number
}
export const DEFAULT_COLOR: VideoColor = { brightness: 128, contrast: 0, hue: 0, saturation: 128, exposure: 128 }

/** Color: `POST gateway /2/50?DevIDNO&Chn&Exposure&Brightness&Constract&Hue&Saturate` (`Constract` es la grafía del CMS). */
export const setVideoColor = (devIdno: string, chn: number, c: VideoColor) =>
  gw<Res>('gateway', 2, 50, { DevIDNO: devIdno, Chn: chn, Exposure: c.exposure, Brightness: c.brightness, Constract: c.contrast, Hue: c.hue, Saturate: c.saturation }, {})

/** Control de vehículo: `GET user /2/7?DevIDNO&CtrlType&Usr&Pwd` (`Pwd` = MD5, contrato del CMS; `vehicleControl.js`). `result:1` = equipo fuera de línea. */
export const sendControl = (devIdno: string, ctrlType: number, account: string, password: string) =>
  gw<Res>('user', 2, 7, { DevIDNO: devIdno, CtrlType: ctrlType, Usr: account, Pwd: md5(password) })

/** Intervalo de reporte GPS (0-3600 s) al equipo GPS (`getGpsDevice`): `GET user /2/15?DevIDNO&Start=1&Type=1&Distance=0&Time` (`gpsReportInterval.js`). */
export const setGpsInterval = (devIdno: string, seconds: number) => gw<Res>('user', 2, 15, { DevIDNO: devIdno, Start: 1, Type: 1, Distance: 0, Time: seconds })

/** Texto TTS como lo envía `issuedInformation.js`: comillas escapadas y SIN saltos de línea (se quitan, no se cambian por espacio). */
export const ttsText = (text: string): string => text.replace(/["]/g, '\\"').replace(/[\r\n]/g, '')

/**
 * TTS: `POST user /2/5` con cuerpo `{DevIDNO, Text (encodeURIComponent), vehiIdnos (placa), Flag}`.
 * `Flag` 0 no es válido: el CMS manda 32768 cuando no se marca ningún tipo.
 */
export const sendTts = (devIdno: string, text: string, flag: number, plate: string) =>
  gw<Res>('user', 2, 5, undefined, { DevIDNO: devIdno, Text: encodeURIComponent(ttsText(text)), vehiIdnos: plate, Flag: flag === 0 ? 32768 : flag })

export interface CaptureResponse {
  result?: number
  FILESTIME?: number | string
  FPATH?: string
  FOFFSET?: string | number
  FLENGTH?: string | number
}
/** Captura: `GET storage /3/5?Type=1&DevIDNO&Chn` (el equipo debe estar en línea; tarda hasta 60 s, por eso se llama con `request`). */
export const capturePicture = (devIdno: string, chn: number, _resolution: number, signal?: AbortSignal) =>
  request<CaptureResponse | undefined>('/api/gw/storage/3/5', { query: { Type: 1, DevIDNO: devIdno, Chn: chn }, timeoutMs: 60_000, signal })

export type ParamProtocol = '808' | '905'

/**
 * Leer parámetros: `POST user /2/74?Command=33028&DevIDNO=<dev>` (905 añade `toMap=1`) sin cuerpo (`{}`).
 * Comando al terminal con espera de hasta 60 s. Respuesta: `{result:0, ...vehi_data}`.
 */
export const readParams = (devIdno: string, _vehicleId: number, protocol: ParamProtocol) =>
  request<(Record<string, unknown> & { result?: number }) | undefined>('/api/gw/user/2/74', {
    method: 'POST',
    query: { Command: 33028, DevIDNO: devIdno, ...(protocol === '905' ? { toMap: 1 } : {}) },
    body: {},
    timeoutMs: 70_000,
  })

/** Escribir parámetros: `POST user /2/74?Command=33027&DevIDNO=<dev|vid>` con `vehi_data` como cuerpo (905 usa el id numérico del vehículo). */
export const writeParams = (devIdno: string, vehicleId: number, protocol: ParamProtocol, values: ParamValues) =>
  request<Res>('/api/gw/user/2/74', {
    method: 'POST',
    query: { Command: 33027, DevIDNO: protocol === '905' ? vehicleId : devIdno },
    body: values,
    timeoutMs: 70_000,
  })
