import { describe, expect, it } from 'vitest'
import { cleanTitle, emptyConfig, MAX_SERIALIZED, parseSavedConfig, pruneConfig, serializeConfig, validateConfig } from './groupConfig'

describe('groupConfig', () => {
  it('lee la captura real de CMSV6 (sp en texto) y recorta lo inválido', () => {
    const cfg = parseSavedConfig({ id: 1, tp: 7, sp: '{"winNum":2,"winVehicleData":{"0":[507],"1":[507,273,273,"x",-1]},"winTitles":{"0":"Window1","1":"<b>Ruta</b>"}}' })
    expect(cfg.grid).toBe(2)
    expect(cfg.windows[0]).toEqual({ title: 'Window1', vehicleIds: [507] })
    expect(cfg.windows[1]?.vehicleIds).toEqual([507, 273])
    expect(cfg.windows[1]?.title).toBe('bRuta/b')
  })
  it('tolera nulos y JSON roto', () => {
    expect(parseSavedConfig(null).windows.every((w) => w.vehicleIds.length === 0)).toBe(true)
    expect(parseSavedConfig({ sp: '{roto' }).grid).toBe(2)
    expect(parseSavedConfig({ sp: '{"winNum":7}' }).grid).toBe(2)
  })
  it('serializa solo ventanas usadas y vuelve a leerse igual', () => {
    const cfg = emptyConfig(2)
    cfg.windows[1] = { title: 'Norte', vehicleIds: [3, 4] }
    const sp = serializeConfig(cfg)
    expect(JSON.parse(sp)).toEqual({ winNum: 2, winVehicleData: { '1': [3, 4] }, winTitles: { '1': 'Norte' } })
    expect(parseSavedConfig(sp).windows[1]).toEqual(cfg.windows[1])
  })
  it('valida el límite de 2048 caracteres y de 500 por ventana', () => {
    const cfg = emptyConfig(1)
    cfg.windows[0]!.vehicleIds = Array.from({ length: 501 }, (_, i) => i + 1)
    expect(validateConfig(cfg)).toMatch(/más de 500/)
    cfg.windows[0]!.vehicleIds = Array.from({ length: 500 }, (_, i) => 100000 + i)
    expect(serializeConfig(cfg).length).toBeGreaterThan(MAX_SERIALIZED)
    expect(validateConfig(cfg)).toMatch(/demasiados/i)
    cfg.windows[0]!.vehicleIds = [1, 2]
    expect(validateConfig(cfg)).toBeNull()
  })
  it('descarta vehículos no autorizados y limpia títulos', () => {
    const cfg = emptyConfig()
    cfg.windows[0]!.vehicleIds = [1, 2, 3]
    expect(pruneConfig(cfg, new Set([2])).windows[0]!.vehicleIds).toEqual([2])
    expect(cleanTitle('a'.repeat(30))).toHaveLength(20)
  })
})
