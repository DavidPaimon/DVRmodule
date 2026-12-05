import { describe, expect, it } from 'vitest'
import { featureFor, registeredNames } from '../../app/featureRegistry'
import { buildSections } from '../navigation/menuMap'
import { fullMenu } from '../../test/utils'

describe('registro de reglas', () => {
  it('registra la portada de la sección y la hoja guize', () => {
    expect(featureFor('section:reglas')).toBeDefined()
    expect(featureFor('guize')).toBeDefined()
    expect(registeredNames()).toEqual(expect.arrayContaining(['section:reglas', 'guize']))
  })

  it('la sección «reglas» existe en el menú real y guize cae en ella', () => {
    const s = buildSections(fullMenu, []).find((x) => x.id === 'reglas')
    expect(s?.leaves.map((l) => l.name)).toContain('guize')
  })
})
