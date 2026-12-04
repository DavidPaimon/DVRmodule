import { cms } from '../../../shared/api/cms'
import { normalizeMarker, toGeometryPayload } from './geometry'
import type { Marker, RawMarker, Shape } from './types'

export async function listMarkers(): Promise<Marker[]> {
  const r = await cms<{ markers?: RawMarker[] }>('StandardLoginAction_allMarkerLists')
  return (r.markers ?? []).map(normalizeMarker)
}

export interface MarkerForm {
  name: string
  color: string
  placeType: number
  share: number
  remark: string
}

export async function saveMarker(form: MarkerForm, shape: Shape, id?: string): Promise<void> {
  const g = toGeometryPayload(shape)
  await cms<unknown>(id ? 'StandardLoginAction_editMark' : 'StandardLoginAction_addMark', undefined, {
    body: {
      ...(id ? { id } : {}),
      name: form.name.trim(),
      color: form.color.replace('#', '').toUpperCase(),
      type: form.placeType,
      share: form.share,
      remark: form.remark.trim(),
      mapType: 1,
      ...g,
    },
  })
}

export const deleteMarker = (id: string) => cms<unknown>('StandardLoginAction_deleteArea', { id })
