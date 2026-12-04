import { describe, expect, it } from 'vitest'
import { mediaUrl } from './mediaUrl'

describe('mediaUrl', () => {
  it('arma ruta y query, omite nulos', () => {
    expect(mediaUrl('/live', { devIdno: 'A1', channel: 0, x: undefined })).toBe('/api/media/live?devIdno=A1&channel=0')
    expect(mediaUrl('files')).toBe('/api/media/files')
  })
})
