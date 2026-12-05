import { describe, expect, it } from 'vitest'
import { applyClick, clear, initialDraw, moveVertex, selectTool, setPointCoords, setRadius, undo, vertices } from './draw'
import { distanceMeters, normalizeMarker, rectanglePoints, selfIntersects, shapeFromMarker, toGeometryPayload, validateShape } from './geometry'
import type { LatLng, Shape } from './types'

describe('validateShape', () => {
  it('exige forma', () => expect(validateShape(null)).toMatch(/Dibuja/))
  it('punto: rango de latitud y longitud', () => {
    expect(validateShape({ kind: 'point', pos: [19, -99] })).toBeUndefined()
    expect(validateShape({ kind: 'point', pos: [91, 0] })).toMatch(/fuera de rango/)
    expect(validateShape({ kind: 'point', pos: [0, 181] })).toMatch(/fuera de rango/)
    expect(validateShape({ kind: 'point', pos: [NaN, 0] })).toMatch(/fuera de rango/)
  })
  it('círculo: radio positivo y acotado', () => {
    expect(validateShape({ kind: 'circle', center: [1, 1], radius: 50 })).toBeUndefined()
    expect(validateShape({ kind: 'circle', center: [1, 1], radius: 0 })).toMatch(/radio/)
    expect(validateShape({ kind: 'circle', center: [1, 1], radius: 1e7 })).toMatch(/demasiado grande/)
  })
  it('rectángulo: con área', () => {
    expect(validateShape({ kind: 'rectangle', a: [0, 0], b: [1, 1] })).toBeUndefined()
    expect(validateShape({ kind: 'rectangle', a: [0, 0], b: [0, 5] })).toMatch(/no tiene área/)
  })
  it('polígono: ≥3 vértices y sin lados cruzados', () => {
    expect(validateShape({ kind: 'polygon', points: [[0, 0], [0, 1]] })).toMatch(/al menos 3/)
    expect(validateShape({ kind: 'polygon', points: [[0, 0], [0, 1], [1, 1]] })).toBeUndefined()
    const bowtie: LatLng[] = [[0, 0], [1, 1], [0, 1], [1, 0]]
    expect(selfIntersects(bowtie)).toBe(true)
    expect(validateShape({ kind: 'polygon', points: bowtie })).toMatch(/se cruzan/)
  })
  it('ruta: ≥2 puntos, puede cruzarse', () => {
    expect(validateShape({ kind: 'route', points: [[0, 0]] })).toMatch(/al menos 2/)
    expect(validateShape({ kind: 'route', points: [[0, 0], [1, 1], [0, 1], [1, 0]] })).toBeUndefined()
  })
})

describe('serialización de geometría', () => {
  const shapes: Shape[] = [
    { kind: 'point', pos: [19.4, -99.1] },
    { kind: 'circle', center: [19.4, -99.1], radius: 250 },
    { kind: 'rectangle', a: [19, -99], b: [20, -98] },
    { kind: 'polygon', points: [[19, -99], [19, -98], [20, -98.5]] },
    { kind: 'route', points: [[19, -99], [19.5, -98.5], [20, -98]] },
  ]
  it.each(shapes.map((s) => [s.kind, s] as const))('%s: ida y vuelta', (_k, shape) => {
    const g = toGeometryPayload(shape)
    const back = shapeFromMarker({ i: 1, m: g.markerType, jingDu: g.jingDu, weiDu: g.weiDu, radius: g.radius })
    expect(back).toEqual(shape)
  })
  it('longitudes en jingDu y latitudes en weiDu', () => {
    expect(toGeometryPayload({ kind: 'point', pos: [19.4, -99.1] })).toEqual({ markerType: 1, jingDu: '-99.1', weiDu: '19.4', radius: 0 })
    expect(toGeometryPayload({ kind: 'circle', center: [1, 2], radius: 10.6 })).toMatchObject({ markerType: 10, radius: 11 })
  })
  it('el rectángulo se guarda como markerType 2 con dos esquinas; el círculo como 10 y los demás con radio 0', () => {
    expect(toGeometryPayload(shapes[2]!)).toEqual({ markerType: 2, jingDu: '-99,-98', weiDu: '19,20', radius: 0 })
    expect(toGeometryPayload(shapes[3]!).radius).toBe(0)
    expect(rectanglePoints([0, 0], [1, 2])).toHaveLength(4)
  })
  it('marcas sin coordenadas o con datos rotos dan null', () => {
    expect(shapeFromMarker({ i: 1, m: 3 })).toBeNull()
    expect(shapeFromMarker({ i: 1, m: 3, jingDu: '1,2', weiDu: '1,2' })).toBeNull()
    expect(shapeFromMarker({ i: 1, m: 1, lat: 'x', lon: 'y' })).toBeNull()
  })
  it('lee marcas cortas del CMS', () => {
    const m = normalizeMarker({ i: 4, n: 'Muelle', m: 10, t: 0, s: 1, lat: 10, lon: -70, radius: 100, color: 'abcdef' })
    expect(m).toMatchObject({ id: '4', name: 'Muelle', share: 1, color: 'abcdef', shape: { kind: 'circle', radius: 100 } })
  })
  it('distancia: ~111 km por grado de latitud', () => {
    expect(distanceMeters([0, 0], [1, 0])).toBeGreaterThan(110_000)
    expect(distanceMeters([0, 0], [1, 0])).toBeLessThan(112_000)
  })
})

describe('dibujo (sin mapa)', () => {
  it('polígono: cada toque añade un vértice; deshacer quita el último', () => {
    let s = initialDraw()
    s = applyClick(s, [0, 0])
    s = applyClick(s, [0, 1])
    s = applyClick(s, [1, 1])
    expect(vertices(s.shape)).toHaveLength(3)
    s = undo(s)
    expect(vertices(s.shape)).toHaveLength(2)
    s = undo(undo(s))
    expect(s.shape).toBeNull()
  })
  it('círculo: dos toques (centro y borde) y el radio se ajusta a mano', () => {
    let s = selectTool(initialDraw(), 'circle')
    s = applyClick(s, [0, 0])
    expect(s.anchor).toEqual([0, 0])
    s = applyClick(s, [0, 0.001])
    expect(s.shape).toMatchObject({ kind: 'circle', center: [0, 0] })
    expect((s.shape as { radius: number }).radius).toBeGreaterThan(100)
    s = setRadius(s, 500)
    expect(s.shape).toMatchObject({ radius: 500 })
  })
  it('rectángulo: dos esquinas', () => {
    let s = selectTool(initialDraw(), 'rectangle')
    s = applyClick(s, [0, 0])
    expect(s.shape).toBeNull()
    s = applyClick(s, [1, 2])
    expect(s.shape).toEqual({ kind: 'rectangle', a: [0, 0], b: [1, 2] })
  })
  it('punto: el último toque manda y se puede escribir latitud y longitud', () => {
    let s = selectTool(initialDraw(), 'point')
    s = applyClick(applyClick(s, [0, 0]), [5, 5])
    expect(s.shape).toEqual({ kind: 'point', pos: [5, 5] })
    expect(setPointCoords(s, [7, 8]).shape).toEqual({ kind: 'point', pos: [7, 8] })
  })
  it('arrastrar un vértice lo mueve; cambiar de herramienta borra la forma', () => {
    let s = initialDraw({ kind: 'route', points: [[0, 0], [1, 1]] })
    s = moveVertex(s, 1, [2, 2])
    expect(s.shape).toEqual({ kind: 'route', points: [[0, 0], [2, 2]] })
    expect(selectTool(s, 'polygon').shape).toBeNull()
    expect(clear(s).shape).toBeNull()
  })
})
