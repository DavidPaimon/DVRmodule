import { STATE_LABEL } from '../data/normalize'
import type { VehicleState } from '../types'
import { glyphSvg, type GlyphOptions } from './glyph'

/** Forma del estado (decorativa; acompáñala siempre del texto). */
export function StateGlyph({ state, ...opts }: { state: VehicleState } & GlyphOptions) {
  return <span aria-hidden className="inline-flex shrink-0" dangerouslySetInnerHTML={{ __html: glyphSvg(state, opts) }} />
}

/** Forma + texto del estado. */
export function StateBadge({ state, className }: { state: VehicleState; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${className ?? ''}`}>
      <StateGlyph state={state} size={16} />
      {STATE_LABEL[state]}
    </span>
  )
}
