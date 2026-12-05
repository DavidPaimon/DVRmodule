// Genera real.generated.ts desde el código REAL del espejo autenticado (deviceParamConfig*.js + lang_es.js).
// Uso: node gen-real.mjs <ruta a .analysis>   (solo lectura del espejo; determinista)
import fs from 'node:fs'
import vm from 'node:vm'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const A = process.argv[2]
if (!A) throw new Error('Falta la ruta a .analysis')
const here = dirname(fileURLToPath(import.meta.url))
const lang = new vm.Script(`${fs.readFileSync(`${A}/lang_es.js`, 'utf8')}\nnew langSpanish()`).runInNewContext({})
const LP = new Proxy(lang, { get: (t, k) => (k in t ? t[k] : k === 'date' ? 'Fecha' : `«${String(k)}»`) })
const fnSrc = (src, name) => {
  const i = src.indexOf(`function ${name}(`)
  if (i < 0) return null
  let d = 0
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') d++
    else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1)
  }
  return null
}
const clean = (s) => String(s).replace(/\[(\d+)\]$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim()

function extract(file) {
  const src = fs.readFileSync(file, 'utf8')
  const ctx = vm.createContext({ parent: { lang: LP }, lang: LP, FactoryType: '' })
  const run = (name, ...a) => {
    const s = fnSrc(src, name)
    if (!s) return null
    try { vm.runInContext(s, ctx); return vm.runInContext(`${name}(${a.map((x) => JSON.stringify(x)).join(',')})`, ctx) } catch { return null }
  }
  const save = src.slice(src.indexOf('vehi_data = {}') >= 0 ? src.indexOf('vehi_data = {}') : 0)
  const keyAt = (seg) => { const k = seg.match(/vehi_data\['(\w+)'\](?:\['(\w+)'\])?\s*=/); return k ? (k[2] ? `${k[1]}.${k[2]}` : k[1]) : null }
  const selects = {}
  for (const m of src.matchAll(/appendSelect\((\w+)\(\)\s*,\s*["']#select-(\w+)["']/g)) {
    const name = m[2]
    const r = run(m[1])
    if (!r) continue
    const re = new RegExp(`vehi_data\\[[^\\n]*#select-${name} option:selected[^\\n]*`)
    const line = save.match(re)
    if (!line) continue
    const key = keyAt(line[0])
    if (!key) continue
    const plus = /\+\s*1\b/.test(line[0]) ? 1 : 0
    selects[key] = { id: name, options: r.map((o) => ({ label: clean(o.name), value: Number(o.id) + plus })) }
  }
  const multis = {}
  for (const m of src.matchAll(/initAlaemInfo\('(\w+)',\s*(\d+)\)/g)) {
    if (multis[m[1]]) continue
    const items = run('getAlarmItems', Number(m[2]))
    if (!items) continue
    const re = new RegExp(`#select-v_${m[1]} li'\\)\\.size\\(\\)`)
    const i = save.search(re)
    if (i < 0) continue
    const key = keyAt(save.slice(i, i + 900))
    if (key) multis[key] = { id: m[1], bits: items.map((o) => clean(o.name)) }
  }
  return { selects, multis }
}

const base = join(A, 'mirror/808gps/LocationManagement/js')
const r808 = extract(join(base, 'deviceParamConfig.js'))
const r905 = extract(join(base, 'deviceParamConfig_905.js'))
const body = `// GENERADO por gen-real.mjs desde el espejo autenticado (deviceParamConfig*.js + lang_es.js). No editar a mano.
export interface RealSelect { id: string; options: Array<{ label: string; value: number }> }
export interface RealMulti { id: string; bits: string[] }

/** Opciones de los selects (valor = lo que se ENVÍA; el código real suma 1 a algunos). Clave = clave de vehi_data. */
export const SELECTS_808: Record<string, RealSelect> = ${JSON.stringify(r808.selects, null, 1)}
export const SELECTS_905: Record<string, RealSelect> = ${JSON.stringify(r905.selects, null, 1)}

/** Campos de varias casillas: máscara de bits (casilla i = bit i, la primera es el bit 0). */
export const MULTIS_808: Record<string, RealMulti> = ${JSON.stringify(r808.multis, null, 1)}
export const MULTIS_905: Record<string, RealMulti> = ${JSON.stringify(r905.multis, null, 1)}
`
fs.writeFileSync(join(here, 'real.generated.ts'), body)
console.log('808', Object.keys(r808.selects).length, Object.keys(r808.multis).length, '905', Object.keys(r905.selects).length, Object.keys(r905.multis).length)
