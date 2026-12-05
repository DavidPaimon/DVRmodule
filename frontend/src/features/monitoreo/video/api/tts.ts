import { cmsPost } from '../../../../shared/api/cmsPost'

/** Frases fijas de TTS (`issuedInformation.js`, espejo autenticado). Máximo del texto: 1023 caracteres. */
export const TTS_MAX = 1023

export interface FixedPhrase {
  id: number
  content: string
}

const asRec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** `POST StandardTTSAction_getFixedTtsInfoList` → `{infos:[{id, content}]}`. */
export async function fetchFixedPhrases(signal?: AbortSignal): Promise<FixedPhrase[]> {
  const raw = asRec(await cmsPost<unknown>('StandardTTSAction_getFixedTtsInfoList', undefined, { signal }))
  const infos = Array.isArray(raw.infos) ? raw.infos : []
  return infos
    .map(asRec)
    .filter((p) => typeof p.content === 'string' && p.content !== '')
    .map((p) => ({ id: Number(p.id), content: p.content as string }))
}

/** `POST StandardTTSAction_addFixedTtsInfo` con `content=encodeURIComponent(texto)`. */
export const addFixedPhrase = (text: string) => cmsPost<unknown>('StandardTTSAction_addFixedTtsInfo', { content: encodeURIComponent(text) })

/** `POST StandardTTSAction_delFixedTtsInfo?ttsId=<id>`. */
export const deleteFixedPhrase = (id: number) => cmsPost<unknown>('StandardTTSAction_delFixedTtsInfo', { ttsId: id })
