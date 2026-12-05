import { describe, expect, it } from 'vitest'
import { flagsToShield, shieldToFlags } from '../catalog/mapas'
import { changedKeys, readValues, resolveSecrets, toBody, validateSection } from './model'
import type { FieldDef, SectionDef } from './types'

const fields: FieldDef[] = [
  { key: 'a', label: 'A', type: 'text', required: true, maxLength: 5 },
  { key: 'n', label: 'N', type: 'number', min: 1, max: 10 },
  { key: 's', label: 'S', type: 'switch' },
  { key: 'k', label: 'K', type: 'secret' },
  { key: 'l', label: 'L', type: 'list', sep: ';' },
  { key: 'f', label: 'F', type: 'flags', flags: ['x', 'y', 'z'] },
]
const section: SectionDef = { id: 's', title: 'T', fields, save: { action: 'StandardServerAction_x' } }

describe('model', () => {
  it('lee valores y nunca copia un secreto', () => {
    const { values, secretSet } = readValues(fields, { a: 'hola', n: 4, s: '1', k: 'TOP-SECRET', l: 'p;q', f: '1' })
    expect(values).toEqual({ a: 'hola', n: '4', s: true, k: '', l: ['p', 'q'], f: '100' })
    expect(secretSet).toEqual({ k: true })
    expect(JSON.stringify(values)).not.toContain('TOP-SECRET')
  })

  it('arma el cuerpo: secreto vigente fusionado en memoria, formato 1/0 y listas unidas', () => {
    const { values } = readValues(fields, { a: 'x', n: 2, s: true, k: 'old', l: 'p;q', f: '010' })
    const fresh = { k: 'vigente-en-el-cms' }
    expect(toBody(section, values, resolveSecrets(fields, values, fresh))).toEqual({ a: 'x', n: 2, s: '1', k: 'vigente-en-el-cms', l: 'p;q', f: '010' })
    expect(toBody(section, { ...values, k: 'nuevo' }, resolveSecrets(fields, { ...values, k: 'nuevo' }, fresh)).k).toBe('nuevo')
  })

  it('detecta cambios y valida rangos y obligatorios', () => {
    const { values } = readValues(fields, { a: 'x', n: 2 })
    expect([...changedKeys(fields, { ...values, n: '3' }, values)]).toEqual(['n'])
    expect(validateSection(section, { ...values, a: '', n: '11' })).toEqual({ a: 'Este dato es obligatorio.', n: 'Debe estar entre 1 y 10.' })
    expect(validateSection(section, { ...values, a: 'demasiado', n: '1.5' })).toMatchObject({ a: 'Máximo 5 caracteres.', n: 'Escribe un número entero.' })
  })

  it('convierte el bitmask de mapas ocultos a mapas activos y de vuelta', () => {
    expect(shieldToFlags(0)).toBe('1111111111111')
    expect(shieldToFlags(0b11)).toBe('0011111111111')
    for (const m of [0, 1, 5, 2045, 8191]) expect(flagsToShield(shieldToFlags(m))).toBe(m)
  })
})
