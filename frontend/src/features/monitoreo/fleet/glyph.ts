import type { VehicleState } from '../types'

/** Cada estado se distingue por forma + texto; el color solo refuerza. */
export const STATE_COLOR: Record<VehicleState, string> = {
  moving: 'rgb(var(--success))',
  idle: 'rgb(var(--accent))',
  parked: 'rgb(var(--muted))',
  alarm: 'rgb(var(--danger))',
  invalid: 'rgb(var(--warning))',
  offline: 'rgb(var(--muted))',
}

export interface GlyphOptions {
  size?: number
  /** Rumbo en grados; solo gira la flecha de "en movimiento". */
  heading?: number
  selected?: boolean
}

/** SVG estático (sin texto de usuario) de la forma del estado. */
export function glyphSvg(state: VehicleState, { size = 20, heading = 0, selected = false }: GlyphOptions = {}): string {
  const c = STATE_COLOR[state]
  const stroke = 'stroke:rgb(var(--surface));stroke-width:1.5;stroke-linejoin:round'
  let shape: string
  switch (state) {
    case 'moving':
      shape = `<path d="M12 2 L20 21 L12 16.5 L4 21 Z" style="fill:${c};${stroke}" transform="rotate(${Math.round(heading)} 12 12)"/>`
      break
    case 'idle':
      shape = `<path d="M12 2 L22 12 L12 22 L2 12 Z" style="fill:${c};${stroke}"/>`
      break
    case 'parked':
      shape = `<rect x="4" y="4" width="16" height="16" rx="3" style="fill:${c};${stroke}"/><text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" style="fill:rgb(var(--surface))">P</text>`
      break
    case 'alarm':
      shape = `<path d="M12 2 L22.5 21 H1.5 Z" style="fill:${c};${stroke}"/><text x="12" y="18" text-anchor="middle" font-size="13" font-weight="700" style="fill:#fff">!</text>`
      break
    case 'invalid':
      shape = `<circle cx="12" cy="12" r="9" style="fill:rgb(var(--surface));stroke:${c};stroke-width:2.5;stroke-dasharray:4 2.5"/><text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" style="fill:${c}">?</text>`
      break
    case 'offline':
      shape = `<circle cx="12" cy="12" r="9" style="fill:rgb(var(--surface));stroke:${c};stroke-width:2"/><path d="M7 12 H17" style="stroke:${c};stroke-width:2.5;stroke-linecap:round"/>`
      break
  }
  const halo = selected ? `<circle cx="12" cy="12" r="11.5" style="fill:none;stroke:rgb(var(--accent));stroke-width:2"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${halo}${shape}</svg>`
}
