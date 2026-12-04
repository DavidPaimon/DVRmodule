import { describe, expect, it } from 'vitest'
import { PARAMS_808, PARAMS_905 } from './catalog.generated'
import { allFields, buildValues, fillFromResponse, validateField } from './values'

describe('catálogo generado', () => {
  it('808 y 905 traen pestañas y claves únicas con formato válido', () => {
    for (const tabs of [PARAMS_808, PARAMS_905]) {
      const keys = allFields(tabs).map((f) => f.key)
      expect(keys.length).toBeGreaterThan(50)
      expect(new Set(keys).size).toBe(keys.length)
      expect(keys.every((k) => /^P?\d+(\.P\d+)?$/.test(k))).toBe(true)
    }
    const f808 = allFields(PARAMS_808)
    expect(f808.find((f) => f.key === '129')?.max).toBe(65535)
    expect(f808.find((f) => f.key === '132')?.options?.length).toBe(12)
    expect(f808.some((f) => f.key === 'P117.P1')).toBe(true)
  })
})

describe('valores', () => {
  const fields = allFields(PARAMS_808)
  it('solo envía campos marcados y anida claves compuestas', () => {
    const { values, errors } = buildValues(fields, { '129': '11', 'P117.P1': '3', '131': 'ABC123', '130': '9' }, new Set(['129', 'P117.P1', '131']))
    expect(errors).toEqual({})
    expect(values).toEqual({ '129': 11, P117: { P1: 3 }, '131': 'ABC123' })
  })
  it('valida rango, vacío y no numérico', () => {
    const f = fields.find((x) => x.key === '129')!
    expect(validateField(f, '70000')).toMatch(/como máximo/)
    expect(validateField(f, 'abc')).toMatch(/número entero/)
    expect(validateField(f, '')).toMatch(/Escribe/)
    expect(validateField(f, '65535')).toBeNull()
    expect(buildValues(fields, { '129': '99999' }, new Set(['129'])).errors['129']).toBeTruthy()
  })
  it('lee la respuesta del terminal con claves simples y anidadas, tolerando nulos', () => {
    const out = fillFromResponse(fields, { result: 0, '129': 5, P117: { P1: 2, P2: null }, '130': null })
    expect(out['129']).toBe('5')
    expect(out['P117.P1']).toBe('2')
    expect(out['P117.P2']).toBeUndefined()
    expect(out['130']).toBeUndefined()
    expect(fillFromResponse(fields, undefined)).toEqual({})
  })
})
