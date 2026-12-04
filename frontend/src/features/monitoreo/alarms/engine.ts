import { alarmTypeText, categoryOf, CONTROL_TYPES, HIDDEN_TYPES, IGNORED_TYPES, MESSAGE_TYPES, NON_POLICE_HIDDEN, ONLINE_TYPES, REMOVED_TYPES, startTypeOf } from './catalog/catalog'
import { normalizeAlarm } from './normalize'
import type { Alarm, AlarmEvent, AlarmRow, MainCategory, Notice, NoticeKind, VehicleRef } from './types'

/** Límites de memoria del cliente original (doc 13, sección 4). */
export const LIMITS = { events: 10240, purge: 1024, rowGuids: 100, notices: 100 }

export interface EngineConfig {
  resolve: (devIdno: string) => VehicleRef | undefined
  /** Bloqueo del usuario por tipo (`alarmShield`). */
  isShielded: (stType: number, info: number) => boolean
  /** Vehículos silenciados (`alarmShieldVids`). */
  shieldedVehicleIds: ReadonlySet<number>
  /** Tipos de seguridad activa habilitados (`protocol_`); null = todos. */
  enabledSafetyTypes: ReadonlySet<number> | null
  /** Permiso de intercom (623): sin él se ignoran las solicitudes (127). */
  talkbackAllowed: boolean
}

const DEFAULT_CONFIG: EngineConfig = {
  resolve: () => undefined,
  isShielded: () => false,
  shieldedVehicleIds: new Set(),
  enabledSafetyTypes: null,
  talkbackAllowed: false,
}

export interface IngestResult {
  /** Alarmas nuevas (primer mensaje de un guid, inicio) aptas para sonido y aviso. */
  fresh: Array<{ alarm: Alarm; event: AlarmEvent; row: AlarmRow }>
  online: Alarm[]
  notices: Notice[]
  dropped: number
  batch: number
}

const NOTICE_KIND: Record<number, NoticeKind> = { 21: 'inspection', 28: 'inspection', 29: 'inspection', 70: 'risk', 71: 'risk', 72: 'sharedVideo' }
/** Tipos de seguridad que no se filtran por `protocol_` (doc 13, 5.4). */
const ALWAYS_SAFETY = new Set([638, 688, 696, 664])

export class AlarmEngine {
  private config: EngineConfig = DEFAULT_CONFIG
  private events = new Map<string, AlarmEvent>()
  private rows = new Map<string, AlarmRow>()
  private noticeList: Notice[] = []
  private controlList: Notice[] = []
  private onlineMap = new Map<string, boolean>()
  private unreadSet = new Set<MainCategory>()
  private viewing: MainCategory | null = null
  private seq = 0
  private batchNo = 0
  private listeners = new Set<() => void>()
  private rev = 0

  configure(config: Partial<EngineConfig>): void {
    this.config = { ...this.config, ...config }
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  getRev = (): number => this.rev
  private emit(): void {
    this.rev += 1
    this.listeners.forEach((l) => l())
  }

  reset(): void {
    this.events.clear()
    this.rows.clear()
    this.noticeList = []
    this.controlList = []
    this.onlineMap.clear()
    this.unreadSet.clear()
    this.seq = 0
    this.batchNo = 0
    this.emit()
  }

  /** La categoría abierta no marca pendiente las alarmas que le llegan. */
  setViewing(main: MainCategory | null): void {
    this.viewing = main
    if (main && this.unreadSet.delete(main)) this.emit()
  }

  get unread(): ReadonlySet<MainCategory> {
    return this.unreadSet
  }
  get notices(): readonly Notice[] {
    return this.noticeList
  }
  get control(): readonly Notice[] {
    return this.controlList
  }
  /** `devIdno → en línea` según las alarmas 17/67. */
  get online(): ReadonlyMap<string, boolean> {
    return this.onlineMap
  }
  getEvent(guid: string): AlarmEvent | undefined {
    return this.events.get(guid)
  }
  getRows(main?: MainCategory): AlarmRow[] {
    const out: AlarmRow[] = []
    for (const r of this.rows.values()) if (!main || r.main === main) out.push(r)
    return out.sort((a, b) => b.index - a.index)
  }
  /** Alarmas de una fila, de la más reciente a la más antigua. */
  eventsOfRow(key: string): AlarmEvent[] {
    const row = this.rows.get(key)
    if (!row) return []
    return row.guids.map((g) => this.events.get(g)).filter((e): e is AlarmEvent => Boolean(e)).reverse()
  }
  /** Alarmas de un vehículo en todas las categorías. */
  eventsOfVehicle(vehicleId: number | null, devIdno: string): AlarmEvent[] {
    const out: AlarmEvent[] = []
    for (const r of this.rows.values()) if ((vehicleId !== null && r.vehicleId === vehicleId) || r.devIdno === devIdno) out.push(...this.eventsOfRow(r.key))
    return out.sort((a, b) => (b.start?.time ?? '').localeCompare(a.start?.time ?? ''))
  }
  /** Total de alarmas sin atender en todas las filas. */
  get pendingCount(): number {
    let n = 0
    for (const r of this.rows.values()) n += r.armSum - r.armSumHandled
    return n
  }

  /** Procesa un lote de `alarmlist[]`. Orden: por hora ascendente (doc 13, sección 4). */
  ingest(rawList: unknown[]): IngestResult {
    const batch = ++this.batchNo
    const result: IngestResult = { fresh: [], online: [], notices: [], dropped: 0, batch }
    const alarms = rawList.map((r) => normalizeAlarm(r, batch)).filter((a): a is Alarm => a !== null)
    alarms.sort((a, b) => a.time.localeCompare(b.time))
    let changed = false
    for (const alarm of alarms) {
      if (this.ingestOne(alarm, result)) changed = true
      else result.dropped += 1
    }
    this.purgeIfNeeded()
    if (changed) this.emit()
    return result
  }

  private ingestOne(alarm: Alarm, out: IngestResult): boolean {
    const t = alarm.stType
    if (IGNORED_TYPES.has(t) || HIDDEN_TYPES.has(t) || REMOVED_TYPES.has(t) || MESSAGE_TYPES.has(alarm.type)) return false
    if (alarm.type === 384) {
      // Alarma sin atender a tiempo: el dispositivo viene en `desc`.
      const dev = alarm.desc.split(';')[0]
      if (dev) alarm = { ...alarm, devIdno: dev }
    }
    if (ONLINE_TYPES.has(alarm.type)) {
      this.onlineMap.set(alarm.devIdno, alarm.type === 17)
      out.online.push(alarm)
      return true
    }
    if (NON_POLICE_HIDDEN.has(t)) return false
    const vehicle = this.config.resolve(alarm.devIdno)
    if (alarm.type === 113) return this.addNotice(alarm, vehicle, out)
    if (alarm.type === 127) return this.config.talkbackAllowed ? this.addNotice(alarm, vehicle, out, 'talk', 'Solicitud de conversación') : false
    if (CONTROL_TYPES.has(t)) return this.addNotice(alarm, vehicle, out, 'control', alarmTypeText(t).text)
    if (!vehicle || vehicle.disabled || vehicle.outOfService) return false
    if (this.config.shieldedVehicleIds.has(vehicle.id) || this.config.isShielded(t, alarm.info)) return false
    const startType = startTypeOf(t)
    const cat = categoryOf(startType)
    const enabled = this.config.enabledSafetyTypes
    if (cat.main === 'safety' && enabled && !enabled.has(startType) && !ALWAYS_SAFETY.has(startType)) return false

    let event = this.events.get(alarm.guid)
    const isNew = !event
    if (!event) {
      event = { guid: alarm.guid, devIdno: alarm.devIdno, stType: startType, start: null, end: null, handled: false, handleContent: '', handleWay: 0, rowKey: '', batch: alarm.batch }
      this.events.set(alarm.guid, event)
    }
    if (alarm.isStart) event.start = alarm
    else event.end = alarm

    const rowKey = `${cat.main}:${vehicle.id}`
    let row = this.rows.get(rowKey)
    if (!row) {
      row = { key: rowKey, main: cat.main, vehicleId: vehicle.id, devIdno: alarm.devIdno, plate: vehicle.plate, company: vehicle.company, driver: vehicle.driver ?? '', last: event, armSum: 0, aiArmSum: 0, armSumHandled: 0, guids: [], index: 0 }
      this.rows.set(rowKey, row)
    }
    event.rowKey = rowKey
    if (isNew) {
      row.armSum += 1
      if (cat.main === 'safety') row.aiArmSum += 1
      row.guids.push(alarm.guid)
      if (row.guids.length > LIMITS.rowGuids) row.guids.splice(0, row.guids.length - LIMITS.rowGuids)
    }
    if (alarm.handled && !event.handled) {
      event.handled = true
      event.handleContent = alarm.handleContent
      row.armSumHandled += 1
    }
    row.last = event
    row.index = ++this.seq
    row.driver = vehicle.driver ?? row.driver
    if (this.viewing !== cat.main && isNew) this.unreadSet.add(cat.main)
    if (isNew && alarm.isStart && !alarm.cache) out.fresh.push({ alarm, event, row })
    return true
  }

  private addNotice(alarm: Alarm, vehicle: VehicleRef | undefined, out: IngestResult, forced?: NoticeKind, text?: string): boolean {
    const kind = forced ?? NOTICE_KIND[alarm.info] ?? 'info'
    const label = text ?? alarmTypeText(113, alarm.info).text
    const notice: Notice = {
      id: `${alarm.guid}-${alarm.type}-${alarm.info}`,
      kind,
      time: alarm.time,
      devIdno: alarm.devIdno,
      plate: vehicle?.plate ?? alarm.devIdno,
      text: kind === 'risk' ? `${label}${alarm.p2 ? `: nivel ${alarm.p2}` : ''}` : label,
      alarm,
    }
    const target = kind === 'control' ? this.controlList : this.noticeList
    if (target.some((n) => n.id === notice.id)) return false
    target.unshift(notice)
    if (target.length > (kind === 'control' ? 300 : LIMITS.notices)) target.length = kind === 'control' ? 300 : LIMITS.notices
    out.notices.push(notice)
    return true
  }

  private purgeIfNeeded(): void {
    if (this.events.size <= LIMITS.events) return
    let n = 0
    for (const guid of this.events.keys()) {
      if (n++ >= LIMITS.purge) break
      this.removeEvent(guid)
    }
  }

  private removeEvent(guid: string): void {
    const ev = this.events.get(guid)
    this.events.delete(guid)
    if (!ev) return
    const row = this.rows.get(ev.rowKey)
    if (!row) return
    const i = row.guids.indexOf(guid)
    if (i >= 0) row.guids.splice(i, 1)
    row.armSum = Math.max(0, row.armSum - 1)
    if (ev.handled) row.armSumHandled = Math.max(0, row.armSumHandled - 1)
    if (row.guids.length === 0) this.rows.delete(row.key)
    else if (row.last.guid === guid) {
      const lastGuid = row.guids[row.guids.length - 1]
      const next = lastGuid ? this.events.get(lastGuid) : undefined
      if (next) row.last = next
    }
  }

  /** Marca como atendidas (tras guardar la atención con éxito). */
  markHandled(guids: string[], content: string, way: number): void {
    for (const g of guids) {
      const ev = this.events.get(g)
      if (!ev || ev.handled) {
        if (ev) {
          ev.handleContent = content
          ev.handleWay = way
        }
        continue
      }
      ev.handled = true
      ev.handleContent = content
      ev.handleWay = way
      const row = this.rows.get(ev.rowKey)
      if (row) row.armSumHandled += 1
    }
    this.emit()
  }

  /** Quita las alarmas indicadas de la tabla (bit "Limpiar alarma"). */
  removeGuids(guids: string[]): void {
    guids.forEach((g) => this.removeEvent(g))
    this.emit()
  }

  /** "Vaciar procesadas": quita las atendidas de una categoría. */
  clearProcessed(main: MainCategory): number {
    const del: string[] = []
    for (const r of this.rows.values()) if (r.main === main) for (const g of r.guids) if (this.events.get(g)?.handled) del.push(g)
    del.forEach((g) => this.removeEvent(g))
    this.emit()
    return del.length
  }

  /** "Limpiar todas": vacía la categoría y quita el aviso pendiente. */
  clearAll(main: MainCategory): number {
    const del: string[] = []
    for (const r of this.rows.values()) if (r.main === main) del.push(...r.guids)
    del.forEach((g) => this.removeEvent(g))
    this.unreadSet.delete(main)
    this.emit()
    return del.length
  }

  clearNotices(kind: 'notices' | 'control'): void {
    if (kind === 'notices') this.noticeList = []
    else this.controlList = []
    this.emit()
  }
}

export const alarmEngine = new AlarmEngine()
