import { Video } from 'lucide-react'
import { MAX_STREAMS, useActiveStreams } from './player/streamBudget'

/** Aviso sobre el mapa mientras haya videos abiertos (el proxy admite 12 por sesión). */
export function StreamsOverlay() {
  const n = useActiveStreams()
  if (n === 0) return null
  return (
    <div role="status" className="flex min-h-touch items-center gap-2 rounded bg-surface px-3 text-sm shadow-pop">
      <Video aria-hidden className="h-4 w-4" />
      Video abierto: {n} de {MAX_STREAMS}
    </div>
  )
}
