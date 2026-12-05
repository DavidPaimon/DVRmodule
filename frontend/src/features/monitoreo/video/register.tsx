import { registerLocationSlot } from '../location/slots'
import { CaptureAction, CommandsAction, ParamsAction, PtzAction, TerminalAction, TtsAction } from './actions'
import { StreamsOverlay } from './StreamsOverlay'
import { VideoTab } from './VideoTab'

/** Enchufa video en vivo, cámara PTZ, captura, comandos, mensajes y parámetros a la pantalla `weizhi` sin editarla. */
registerLocationSlot('detailTabs', { id: 'video', label: 'Video', order: 20, render: (vehicle) => <VideoTab vehicle={vehicle} /> })
registerLocationSlot('detailActions', { id: 'video-captura', order: 10, render: (v) => <CaptureAction vehicle={v} /> })
registerLocationSlot('detailActions', { id: 'video-ptz', order: 20, render: (v) => <PtzAction vehicle={v} /> })
registerLocationSlot('detailActions', { id: 'video-tts', order: 30, render: (v) => <TtsAction vehicle={v} /> })
registerLocationSlot('detailActions', { id: 'video-comandos', order: 40, render: (v) => <CommandsAction vehicle={v} /> })
registerLocationSlot('detailActions', { id: 'video-parametros', order: 50, render: (v) => <ParamsAction vehicle={v} /> })
registerLocationSlot('detailActions', { id: 'video-terminal', order: 60, render: (v) => <TerminalAction vehicle={v} /> })
registerLocationSlot('mapOverlays', { id: 'video-streams', order: 90, render: () => <StreamsOverlay /> })
