import { cms } from '../../../shared/api/cms'
import { ApiError } from '../../../shared/api/ApiError'
import { cmsForm, cmsWrite } from '../transport'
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

/** Detalle con la geometría (`findArea`, POST con `id`): la lista corta solo trae lat/lon de los puntos. */
export async function findMarker(id: string): Promise<Marker> {
  const r = await cmsForm<{ marker?: RawMarker }>('StandardLoginAction_findArea', { id })
  if (!r.marker) throw new ApiError(404, 'not_found', 'La geocerca ya no existe.')
  return normalizeMarker({ ...r.marker, i: id })
}

/** `mapType` 10 = mosaicos OSM (getMapName del CMS); al editar se conserva el original. */
export const MAP_TYPE_OSM = 10

export async function saveMarker(form: MarkerForm, shape: Shape, id?: string, mapType?: number): Promise<void> {
  const g = toGeometryPayload(shape)
  await cmsWrite(id ? 'StandardLoginAction_editMark' : 'StandardLoginAction_addMark', undefined, {
    ...(id ? { id } : {}),
    name: form.name.trim(),
    color: form.color.replace('#', '').toUpperCase(),
    type: String(form.placeType),
    share: String(form.share),
    remark: form.remark.trim(),
    mapType: mapType ?? MAP_TYPE_OSM,
    ...g,
  })
}

export const deleteMarker = (id: string) => cms<unknown>('StandardVehicleRuleAction_deleteArea', { id })
