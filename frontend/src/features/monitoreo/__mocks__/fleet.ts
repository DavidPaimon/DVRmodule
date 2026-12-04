/** Flota de ejemplo (determinista) con la forma de `getUserVehicleExForIndex` y `statusEx`. */

const COMPANIES = [
  { id: 2, name: 'COPETRAN PASAJES', groups: ['Bucaramanga', 'Cúcuta'] },
  { id: 12, name: 'COPETRAN CARGA', groups: ['Carga pesada', 'Carga ligera'] },
  { id: 15, name: '(DESMONTADOS)', groups: [] as string[] },
]

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export interface MockOptions {
  size?: number
  seed?: number
}

export interface MockVehicleSeed {
  id: number
  plate: string
  devId: string
  teamId: number
  lat: number
  lng: number
  kind: 'moving' | 'idle' | 'parked' | 'alarm' | 'invalid' | 'offline'
  heading: number
}

export function buildMockSeeds({ size = 120, seed = 7 }: MockOptions = {}): MockVehicleSeed[] {
  const r = rng(seed)
  const teams = mockTeams()
  const leafTeams = teams.filter((t) => !teams.some((x) => x.parentId === t.id) || t.parentId === null).filter((t) => t.id !== 1000)
  const kinds: MockVehicleSeed['kind'][] = ['moving', 'moving', 'moving', 'idle', 'parked', 'parked', 'alarm', 'invalid', 'offline', 'offline']
  return Array.from({ length: size }, (_, i) => {
    const team = leafTeams[i % leafTeams.length]
    return {
      id: 1000 + i,
      plate: `${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + ((i * 7) % 26))}${String.fromCharCode(65 + ((i * 11) % 26))}${String(100 + ((i * 37) % 900))}`,
      devId: String(323000 + i).padStart(12, '0'),
      teamId: team?.id ?? 2,
      lat: 7.1 + r() * 0.5,
      lng: -73.3 + r() * 0.6,
      kind: kinds[Math.floor(r() * kinds.length)] ?? 'parked',
      heading: Math.floor(r() * 360),
    }
  })
}

export function mockTeams() {
  const out: Array<{ id: number; name: string; parentId: number; level: number }> = []
  let gid = 100
  for (const c of COMPANIES) {
    out.push({ id: c.id, name: c.name, parentId: 0, level: 1 })
    for (const g of c.groups) out.push({ id: gid++, name: g, parentId: c.id, level: 2 })
  }
  return out
}

export function buildMockFleetResponse(opts?: MockOptions) {
  const teams = mockTeams()
  const teamName = new Map(teams.map((t) => [t.id, t.name]))
  return {
    result: 0,
    infos: teams,
    vehicles: buildMockSeeds(opts).map((s) => ({
      id: s.id, nm: s.plate, ic: 17, pid: s.teamId, pnm: teamName.get(s.teamId) ?? '', abbr: '',
      dl: [{ id: s.devId, pid: s.teamId, cc: 2, cn: 'CH1,CH2', sim: `300${s.id}`, md: 361, us: 0 }],
      status: 0, icon: 17, chnCount: 2, chnName: 'CH1,CH2', payEnable: false, vehicleType: 0, speedLimit: 80, linesOperation: '',
    })),
  }
}

/** Estado en el instante `tick`: los que se mueven avanzan según su rumbo. */
export function buildMockStatusResponse(devIdnos: string[] | '*', opts?: MockOptions & { tick?: number; now?: number }) {
  const tick = opts?.tick ?? 0
  const now = new Date(opts?.now ?? Date.now())
  const gt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${now.toTimeString().slice(0, 8)}`
  const wanted = devIdnos === '*' ? null : new Set(devIdnos)
  const status = buildMockSeeds(opts)
    .filter((s) => !wanted || wanted.has(s.devId))
    .map((s) => {
      const online = s.kind !== 'offline'
      const moving = s.kind === 'moving' || (s.kind === 'alarm')
      const rad = (s.heading * Math.PI) / 180
      const step = moving ? tick * 0.0004 : 0
      const lat = s.lat + Math.cos(rad) * step
      const lng = s.lng + Math.sin(rad) * step
      let s1 = 0
      if (s.kind !== 'invalid') s1 |= 1
      if (s.kind === 'moving' || s.kind === 'idle' || s.kind === 'alarm') s1 |= 2
      if (s.kind === 'idle' || s.kind === 'parked') s1 |= 2 ** 13
      if (s.kind === 'parked') s1 &= ~2
      if (s.kind === 'alarm') s1 |= 2 ** 14
      return {
        id: s.devId, ol: online ? 1 : 0, gt: s.kind === 'offline' ? '2026-12-01 08:00:00' : gt,
        lng: Math.round(lng * 1e6), lat: Math.round(lat * 1e6), mlng: Math.round(lng * 1e6), mlat: Math.round(lat * 1e6),
        sp: moving ? 300 + (s.id % 50) * 10 : 0, hx: s.heading, lc: 120_000_000 + s.id * 1000, s1, s2: 0, net: 3, sn: 9, pk: s.kind === 'parked' ? 3600 : 0,
        ps: s.id % 3 === 0 ? `Calle ${s.id % 90} #${s.id % 40}-${s.id % 99}, Bucaramanga` : undefined,
      }
    })
  return { result: 0, status }
}
