import { describe, expect, it } from 'vitest'
import { registeredNames } from '../../../app/featureRegistry'
import menu from '../../navigation/__fixtures__/menu.json'
import type { MenuNode } from '../../../shared/api/types'
import { CONFIGS } from '../screens/configs'
import { ENGINE_NAMES } from '../registry'

function leaves(n: MenuNode, acc: string[] = []): string[] {
  const kids = n.subPrivi ?? n.listSubPrivi ?? []
  if (kids.length === 0) acc.push(n.name)
  else kids.forEach((k) => leaves(k, acc))
  return acc
}

describe('registro de seguridad activa', () => {
  const root = (menu as MenuNode[]).find((r) => r.name === 'safety') as MenuNode
  const names = leaves(root)
  const registered = new Set(registeredNames())

  it('todas las hojas del bloque safety tienen pantalla', () => {
    expect(names.length).toBe(40)
    expect(names.filter((n) => !registered.has(n))).toEqual([])
  })
  it('registra la portada de la sección', () => {
    expect(registered.has('section:seguridad')).toBe(true)
  })
  it('cada nombre del motor tiene configuración', () => {
    expect(ENGINE_NAMES.filter((n) => !CONFIGS[n])).toEqual([])
  })
})
