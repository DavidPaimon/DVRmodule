import { afterEach, describe, expect, it, vi } from 'vitest'
import { APPEAL_FILES, checkFile, HANDLE_FILE, TICKET_IMAGES, uploadFile } from '../upload'

afterEach(() => vi.restoreAllMocks())

describe('reglas de subida del CMS', () => {
  it('apelación: mp4, jpg, jpeg, png, doc, docx', () => {
    for (const n of ['a.mp4', 'a.JPG', 'a.jpeg', 'a.png', 'a.doc', 'a.docx']) expect(checkFile({ name: n, size: 10 }, APPEAL_FILES)).toBeUndefined()
    expect(checkFile({ name: 'a.pdf', size: 10 }, APPEAL_FILES)).toMatch(/tipo no permitido/)
    expect(checkFile({ name: 'a.png', size: 0 }, APPEAL_FILES)).toMatch(/vacío/)
    expect(checkFile({ name: 'a.png', size: 501 * 1024 * 1024 }, APPEAL_FILES)).toMatch(/500 MB/)
  })
  it('ticket: imágenes de hasta 10 MB, 6 como máximo', () => {
    expect(TICKET_IMAGES.maxFiles).toBe(6)
    expect(checkFile({ name: 'a.bmp', size: 1024 }, TICKET_IMAGES)).toBeUndefined()
    expect(checkFile({ name: 'a.png', size: 11 * 1024 * 1024 }, TICKET_IMAGES)).toMatch(/10 MB/)
    expect(checkFile({ name: 'a.pdf', size: 1 }, TICKET_IMAGES)).toMatch(/tipo no permitido/)
  })
  it('adjunto del operador: jpg, jpeg, png, txt, doc, docx, pdf hasta 10 000 KB', () => {
    expect(checkFile({ name: 'a.pdf', size: 1 }, HANDLE_FILE)).toBeUndefined()
    expect(checkFile({ name: 'a.png', size: 10001 * 1024 }, HANDLE_FILE)).toMatch(/MB/)
    expect(checkFile({ name: 'a.mp4', size: 1 }, HANDLE_FILE)).toMatch(/tipo no permitido/)
  })
})

describe('uploadFile', () => {
  it('envía multipart con el campo, la consulta y el token CSRF', async () => {
    document.cookie = 'dvr_csrf=tok; Path=/'
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ result: 0, filePath: '/f/a.png' }), { status: 200 }))
    const res = await uploadFile('WebuploaderAction_ajaxAttachAllFileUploadEx', 'upload', new File(['x'], 'a.png'), { folderName: 'alarmAppeal' }, { json: '{}' })
    expect(res.filePath).toBe('/f/a.png')
    const [url, init] = spy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/cms/WebuploaderAction_ajaxAttachAllFileUploadEx?folderName=alarmAppeal')
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('tok')
    const form = init.body as FormData
    expect((form.get('upload') as File).name).toBe('a.png')
    expect(form.get('json')).toBe('{}')
  })
  it('result distinto de 0 es error con el mensaje del CMS; HTTP de error también', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ result: 104, msg: 'Demasiados' }), { status: 200 }))
    await expect(uploadFile('A_b', 'upload', new File(['x'], 'a.png'))).rejects.toThrow('Demasiados')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ code: 'unsupported_media_type', message: 'Solo form o JSON.' }), { status: 415 }))
    await expect(uploadFile('A_b', 'upload', new File(['x'], 'a.png'))).rejects.toThrow('Solo form o JSON.')
  })
})
