import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { buildMockFleetResponse, buildMockStatusResponse } from '../__mocks__/fleet'
import { normalizeFleet, normalizeStatuses, toMonitorVehicles } from '../data/normalize'
import { glyphSvg } from '../fleet/glyph'
import { availableLayers, isMapTypeBlocked } from './layers'
import { FleetMap } from './FleetMap'
import { iconKey, markerLabel } from './markers'

const vehicles = toMonitorVehicles(normalizeFleet(buildMockFleetResponse({ size: 40 })), normalizeStatuses(buildMockStatusResponse('*', { size: 40 })))

describe('formas por estado (no solo color)', () => {
  it('cada estado tiene una forma distinta', () => {
    const states = ['moving', 'idle', 'parked', 'alarm', 'invalid', 'offline'] as const
    const shapes = states.map((s) => glyphSvg(s).replace(/style="[^"]*"/g, ''))
    expect(new Set(shapes).size).toBe(states.length)
  })
  it('la flecha gira con el rumbo y el seleccionado lleva halo', () => {
    expect(glyphSvg('moving', { heading: 90 })).toContain('rotate(90 12 12)')
    expect(glyphSvg('parked', { selected: true })).toContain('r="11.5"')
  })
  it('el icono solo cambia al cambiar de estado, sector de rumbo o selección', () => {
    const v = vehicles.find((x) => x.live.state === 'moving')!
    const near = { ...v, live: { ...v.live, headingDeg: v.live.headingDeg + 1 } }
    expect(iconKey(v, false)).toBe(iconKey(near, false))
    expect(iconKey(v, false)).not.toBe(iconKey(v, true))
  })
  it('la etiqueta accesible incluye placa y estado', () => {
    const v = vehicles.find((x) => x.live.state === 'offline')!
    expect(markerLabel(v)).toBe(`${v.plate}: Fuera de línea`)
  })
})

describe('capas', () => {
  it('OSM siempre está; Google se puede quitar; offline solo si se pide', () => {
    expect(availableLayers().map((l) => l.id)).toEqual(['osm', 'google', 'googleSat'])
    expect(availableLayers({ google: false }).map((l) => l.id)).toEqual(['osm'])
    expect(availableLayers({ offline: true }).map((l) => l.id)).toContain('offline')
  })
  it('respeta mapShield (bit 8 = tipo 10 OSM bloqueado)', () => {
    // SHIELD_ORDER: [3,1,9,4,7,8,12,0,10,11,18] -> tipo 10 es el índice 8
    expect(isMapTypeBlocked(2 ** 8, 10)).toBe(true)
    expect(isMapTypeBlocked(2 ** 8, 11)).toBe(false)
    expect(availableLayers({ mapShield: 2 ** 8 }).map((l) => l.id)).not.toContain('osm')
  })
})

describe('FleetMap', () => {
  it('monta con vehículos, expone controles accesibles y los botones reaccionan', async () => {
    const onFollow = vi.fn()
    render(<div style={{ height: 400, width: 600 }}><FleetMap vehicles={vehicles} selectedId={vehicles.find((v) => v.live.lat !== null)!.id} onFollowChange={onFollow} /></div>)
    expect(screen.getByRole('region', { name: 'Mapa de la flota' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver toda la flota' })).toBeEnabled()
    const cluster = screen.getByRole('button', { name: 'Agrupar marcadores' })
    expect(cluster).toHaveAttribute('aria-pressed', 'true')
    const user = userEvent.setup()
    await user.click(cluster)
    expect(cluster).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Seguir al vehículo seleccionado' }))
    expect(onFollow).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Capas del mapa' }))
    expect(screen.getByRole('radio', { name: 'Mapa (OpenStreetMap)' })).toBeChecked()
  })

  it('sin posiciones válidas avisa; sin vehículos no estorba', () => {
    const noPos = vehicles.map((v) => ({ ...v, live: { ...v.live, lat: null, lng: null } }))
    const { unmount } = render(<FleetMap vehicles={noPos} />)
    expect(screen.getByText('Ningún vehículo tiene posición GPS válida.')).toBeInTheDocument()
    unmount()
    render(<FleetMap vehicles={[]} />)
    expect(screen.queryByText('Ningún vehículo tiene posición GPS válida.')).not.toBeInTheDocument()
  })
})
