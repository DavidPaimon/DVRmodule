import type { EntityConfig, Row } from '../engine/types'
import { col, colMap, opt, str } from './common'

const POSICION = [opt(0, 'App, pantalla de inicio'), opt(1, 'Web, página de inicio de sesión')]

/** El alta exige subir una imagen (multipart), que la pasarela aún no admite: aquí solo se consulta, edita y borra. */
export const banners: EntityConfig = {
  id: 'banners',
  menuName: 'BannerManagement',
  title: 'Banners',
  description: 'Imágenes que se muestran en la app y en la página de acceso.',
  singular: 'banner',
  gender: 'm',
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'linkUrl') || `banner ${str(r, 'sortNo') || str(r, 'id')}`,
  list: { action: 'StandardBannerManagementAction_loadBanner', searchParam: 'name', searchPlaceholder: 'Texto a buscar' },
  columns: [
    col('imgUrl', 'Imagen', 'imgUrl', { primary: true }),
    col('linkUrl', 'Enlace'),
    col('sortNo', 'Orden'),
    colMap('position', 'Ubicación', POSICION),
  ],
  fields: [
    { name: 'linkUrl', label: 'Enlace', type: 'url', maxLength: 100, hint: 'Debe empezar por http:// o https://.' },
    { name: 'position', label: 'Ubicación', type: 'select', options: POSICION, required: true, asNumber: true, default: '0' },
    { name: 'sortNo', label: 'Orden', type: 'select', options: [opt(1, '1'), opt(2, '2'), opt(3, '3')], required: true, asNumber: true, default: '1', hint: 'Hasta 3 imágenes por ubicación; cada orden se usa una sola vez.' },
  ],
  find: { action: 'StandardBannerManagementAction_findBanner', idParam: 'id', pick: (resp) => (resp.info ?? {}) as Row },
  save: {
    action: 'StandardBannerManagementAction_bannerOperat',
    encoding: 'json-field',
    query: (_v, o): Record<string, string> => (o ? { id: str(o, 'id') } : {}),
    // Claves del formulario original: id, PictureUrl (imagen actual, sin cambios), linkUrl, Sort, position.
    build: (v, o) => ({ id: o?.id, PictureUrl: String(o?.imgUrl ?? '').replace(/\\/g, '/'), linkUrl: String(v.linkUrl ?? '').trim(), Sort: String(v.sortNo), position: String(v.position) }),
  },
  noCreate: true,
  remove: { action: 'StandardBannerManagementAction_delBanner', idParam: 'id' },
  emptyHint: 'Todavía no hay banners. Para crear uno hay que subir una imagen, algo que esta versión aún no permite.',
  notes: 'La imagen no se puede cambiar desde aquí.',
}
