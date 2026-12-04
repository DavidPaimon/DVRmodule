import { describe, expect, it } from 'vitest'
import { md5 } from './md5'

describe('md5', () => {
  it('coincide con los vectores conocidos', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5('000000')).toBe('670b14728ad9902aecba32e22fa4f6bd')
    expect(md5('The quick brown fox jumps over the lazy dog')).toBe('9e107d9d372bb6826bd81d3542a419d6')
    expect(md5('a'.repeat(100))).toBe('36a92cc94a9e0fa21f625f8bfb007adf')
  })
})
