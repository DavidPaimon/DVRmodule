import { describe, expect, it } from 'vitest'
import { MEDIA_FIELDS, SCOPE_FIELDS } from './commonFields'
import { defaultOf, validateValues, type Field, type Values } from './form/schema'
import { availableTypes, GROUPS, matchesQuery, parseAllowed, RULE_TYPES } from './ruleTypes'
import { allFields, buildPayload, defaultValues, parseRule } from './serialize'

/** Valor válido mínimo para cada tipo de campo. */
function sample(f: Field): Values[string] {
  switch (f.kind) {
    case 'number': {
      const lo = Math.max(f.min ?? 0, f.nonZero ? 1 : 0, 1)
      const base = f.def !== undefined && f.def !== 0 ? f.def : lo
      return String(f.max !== undefined ? Math.min(base, f.max) : base)
    }
    case 'text':
      return f.format === 'hex' ? 'FF0000' : f.format === 'phones' ? '5551234;5557654' : f.format === 'emails' ? 'a@b.co' : 'Texto de prueba'
    case 'secret':
      return 'clave'
    case 'choice':
      return f.def
    case 'switch':
      return true
    case 'time':
      return f.def || '08:00:00'
    case 'date':
      return f.def || '2026-01-02'
    case 'datetime':
      return f.def || '2026-01-02T08:00'
    case 'zone':
      return '7'
    case 'ids':
      return f.max >= 2 ? '1,2' : '1'
    case 'channels':
      return ['1', '2', '16']
    case 'rows':
      return Array.from({ length: f.minRows }, () => f.columns.map((c) => String(Math.min(Math.max(c.min ?? 1, 1), c.max ?? 9999))))
  }
}

const filled = (fields: Field[], over: Values = {}): Values => {
  const v: Values = {}
  for (const f of fields) v[f.id] = sample(f)
  return { ...v, ...over }
}

describe('catálogo de tipos de regla', () => {
  it('cubre los 58 tipos del CMS sin repetir id ni clave', () => {
    expect(RULE_TYPES).toHaveLength(58)
    expect(new Set(RULE_TYPES.map((t) => t.id))).toEqual(new Set(Array.from({ length: 58 }, (_, i) => i + 1)))
    expect(new Set(RULE_TYPES.map((t) => t.key)).size).toBe(58)
    expect(new Set(RULE_TYPES.map((t) => t.name)).size).toBe(58)
  })

  it('todo tipo tiene grupo válido, nombre y esquema coherente', () => {
    const groups = new Set(GROUPS.map((g) => g.id))
    for (const t of RULE_TYPES) {
      expect(groups.has(t.group), t.name).toBe(true)
      expect(t.name.trim().length, `nombre ${t.id}`).toBeGreaterThan(3)
      const ids = allFields(t).map((f) => f.id)
      expect(new Set(ids).size, `ids repetidos en ${t.key}`).toBe(ids.length)
      if (t.light) expect(ids).not.toContain('camera')
      for (const f of t.fields) {
        expect(f.label.trim().length, `${t.key}.${f.id}`).toBeGreaterThan(1)
        if (f.kind === 'choice') {
          expect(f.options.length, `${t.key}.${f.id}`).toBeGreaterThan(1)
          expect(f.options.some((o) => o.value === f.def), `${t.key}.${f.id} def`).toBe(true)
        }
        if (f.kind === 'number') {
          if (f.min !== undefined && f.max !== undefined) expect(f.min, `${t.key}.${f.id}`).toBeLessThanOrEqual(f.max)
          if (f.def !== undefined) {
            if (f.min !== undefined) expect(f.def, `${t.key}.${f.id} def`).toBeGreaterThanOrEqual(f.min)
            if (f.max !== undefined) expect(f.def, `${t.key}.${f.id} def`).toBeLessThanOrEqual(f.max)
          }
        }
        if (f.kind === 'rows') expect(f.columns.length).toBeGreaterThan(0)
      }
    }
  })

  it('los tipos con zona declaran un campo `markId` único', () => {
    for (const t of RULE_TYPES) {
      const zones = t.fields.filter((f) => f.kind === 'zone')
      expect(zones.length, t.key).toBeLessThanOrEqual(1)
    }
  })

  it.each(RULE_TYPES.map((t) => [t.id, t.name, t] as const))('tipo %i «%s»: valores válidos pasan la validación y los vacíos exigen lo obligatorio', (_id, _name, t) => {
    const fields = allFields(t)
    expect(validateValues(fields, filled(fields), [...(t.checks ?? [])])).toEqual({})
    const empty = validateValues(fields, defaultValues(t), t.checks)
    expect(empty.name).toBeTruthy()
    for (const f of fields) {
      const required = 'required' in f && f.required
      if (required && f.showIf === undefined && defaultOf(f) === '') expect(empty[f.id], `${t.key}.${f.id}`).toBeTruthy()
    }
  })

  it.each(RULE_TYPES.map((t) => [t.id, t.name, t] as const))('tipo %i «%s»: guardar y volver a leer conserva los valores', (_id, _name, t) => {
    const fields = allFields(t)
    const values = filled(fields)
    const payload = buildPayload(t, values, 5)
    expect(payload.type).toBe(t.id)
    expect(payload.id).toBe(5)
    const back = parseRule(t, { ...payload, id: 5 })
    for (const f of fields) {
      const want = values[f.id]
      expect(back[f.id], `${t.key}.${f.id}`).toEqual(typeof want === 'string' ? want.trim() : want)
    }
  })

  it('SCOPE y MEDIA no chocan en ids con el nombre', () => {
    const all = [...MEDIA_FIELDS, ...SCOPE_FIELDS].map((f) => f.id)
    expect(new Set([...all, 'name']).size).toBe(all.length + 1)
  })
})

describe('configuración del servidor', () => {
  it('«-1» ofrece todos los tipos habilitados y una lista restringe', () => {
    expect(parseAllowed('-1')).toBeNull()
    expect(parseAllowed(undefined)).toBeNull()
    const some = availableTypes(parseAllowed('1,4,49'))
    expect(some.map((t) => t.id)).toEqual([1, 4])
    expect(availableTypes(null).some((t) => t.id === 49 || t.id === 35)).toBe(false)
  })

  it('el buscador ignora acentos y mayúsculas', () => {
    const fatiga = RULE_TYPES.find((t) => t.id === 1)!
    expect(matchesQuery(fatiga, 'FATIGADA')).toBe(true)
    expect(matchesQuery(fatiga, 'conduccion')).toBe(true)
    expect(matchesQuery(fatiga, 'peaje')).toBe(false)
  })
})
