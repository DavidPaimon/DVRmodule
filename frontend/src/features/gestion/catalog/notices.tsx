import type { EntityConfig, Field } from '../engine/types'
import { col, colDateTime, opt, str } from './common'
import { ChecklistField } from '../engine/ChecklistField'

const ALCANCE = [opt(0, 'Todos los departamentos'), opt(1, 'Empresas específicas')]
const MODO = [opt(0, 'Avisar mientras no se lea'), opt(1, 'Avisar siempre')]

/** Convierte el contenido guardado (HTML escapado) en texto plano, sin ejecutar nada. */
export function htmlToText(stored: unknown): string {
  let s = stored === null || stored === undefined ? '' : String(stored)
  s = new DOMParser().parseFromString(s, 'text/html').body.textContent ?? ''
  s = s.replace(/<br\s*\/?>/gi, '\n')
  s = new DOMParser().parseFromString(s, 'text/html').body.textContent ?? ''
  return s.trim()
}

/** El CMS guarda el contenido como HTML escapado: el texto plano se escapa antes de enviarlo. */
export function textToStored(plain: string): string {
  const html = plain.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>')
  return html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const fields: Field[] = [
  { name: 'title', label: 'Título', type: 'text', maxLength: 100, required: true, wide: true },
  { name: 'content', label: 'Mensaje', type: 'textarea', maxLength: 2048, required: true, wide: true },
  { name: 'noticeScope', label: 'Quién lo recibe', type: 'select', options: ALCANCE, asNumber: true, default: '0' },
  { name: 'showType', label: 'Cómo se muestra', type: 'select', options: MODO, asNumber: true, default: '0' },
  {
    name: 'companyIds',
    label: 'Empresas que lo reciben',
    type: 'custom',
    wide: true,
    render: (p) => <ChecklistField {...p} source="companies" />,
    validate: (v, values) => (String(values.noticeScope) === '1' && !String(v ?? '').trim() ? 'Elige al menos una empresa.' : undefined),
  },
]

export const notices: EntityConfig = {
  id: 'anuncios',
  menuName: 'AnnouncementNotice',
  title: 'Anuncios',
  description: 'Avisos que verán los usuarios al entrar a la plataforma.',
  singular: 'anuncio',
  gender: 'm',
  privileges: { create: [903], edit: [903], remove: [903] },
  rowId: (r) => str(r, 'id'),
  rowLabel: (r) => str(r, 'title'),
  list: { action: 'StandardAnnouncementNoticeAction_loadInfo', searchParam: 'name', searchPlaceholder: 'Título' },
  columns: [
    col('title', 'Título', 'title', { primary: true }),
    { key: 'content', header: 'Mensaje', render: (r) => { const t = htmlToText(r.content); return t.length > 90 ? `${t.slice(0, 90)}…` : t || '—' } },
    col('accountName', 'Emitido por'),
    { key: 'scope', header: 'Destinatarios', render: (r) => (r.noticeScope === 1 ? str(r, 'companyName') || 'Empresas específicas' : 'Todos') },
    { key: 'show', header: 'Se muestra', render: (r) => MODO.find((o) => o.value === str(r, 'showType'))?.label ?? '—' },
    colDateTime('update_time', 'Actualizado'),
  ],
  fields,
  find: { action: 'StandardAnnouncementNoticeAction_findInfo', idParam: 'id', query: { type: 'edit' } },
  toValues: (rec) => ({
    title: str(rec, 'title'),
    content: htmlToText(rec.content ?? rec.addContent1),
    noticeScope: str(rec, 'noticeScope') || '0',
    showType: str(rec, 'showType') || '0',
    companyIds: str(rec, 'companyIds'),
  }),
  save: {
    action: 'StandardAnnouncementNoticeAction_addInfo',
    encoding: 'json-field',
    query: (_v, o, m) => ({ id: o ? str(o, 'id') : '', type: m }),
    // TODO-verificar: claves addTitle/addContent1/companyIds según el análisis del formulario original.
    build: (v) => ({
      addTitle: String(v.title).trim(),
      addContent1: textToStored(String(v.content)),
      noticeScope: Number(v.noticeScope),
      companyIds: Number(v.noticeScope) === 1 ? String(v.companyIds) : '',
      showType: Number(v.showType),
      selCompanyId: '',
    }),
  },
  remove: { action: 'StandardAnnouncementNoticeAction_delInfo', idParam: 'id' },
  notes: 'El mensaje se guarda como texto sin formato.',
}
