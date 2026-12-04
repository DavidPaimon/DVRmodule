import { describe, expect, it } from 'vitest'
import { alarmPosition, cleanGuid, normalizeRisk, normalizeSafetyConfig, parseAlarmTime, parseCsv } from './normalize'

describe('normalizadores del Monitor AI', () => {
  it('lee la configuración y conserva el valor previo con «?» o ausente', () => {
    const first = normalizeSafetyConfig({ aiAlarmShield: '1,2', aiArmSoundEnable: 1, aiAlarmSoundEnableString: '800,801', aiArmWinOccasion: 0, protocol_: '800,801' })
    expect(first).toMatchObject({ shield: [1, 2], soundEnabled: true, soundTypes: [800, 801], winOccasion: 0, protocol: [800, 801] })
    const next = normalizeSafetyConfig({ aiAlarmShield: '?', aiArmSoundEnable: '?', protocol_: '-1' }, first)
    expect(next.shield).toEqual([1, 2])
    expect(next.soundEnabled).toBe(true)
    expect(next.protocol).toBeNull()
  })
  it('tolera respuestas vacías o rotas', () => {
    expect(normalizeSafetyConfig(null).protocol).toBeNull()
    expect(normalizeRisk('x', 'vehicle')).toEqual([])
    expect(normalizeRisk([null, { vehiID: 'a' }, { vehiID: 3, riskLevelCur: 2 }], 'vehicle')).toHaveLength(1)
    expect(parseCsv(' 1, x,3,, ')).toEqual([1, 3])
  })
  it('interpreta horas, guid y posición en 1e-6', () => {
    expect(parseAlarmTime(1_764_835_200)).toBe(1_764_835_200_000)
    expect(parseAlarmTime('')).toBeNull()
    expect(cleanGuid('ab-12/3.x y')).toBe('ab12/3.xy')
    expect(alarmPosition({ jingDu: 0, weiDu: 0 })).toBeNull()
    expect(alarmPosition({ jd: -74100000, wd: 4600000 })).toBe('4.600000, -74.100000')
  })
})
