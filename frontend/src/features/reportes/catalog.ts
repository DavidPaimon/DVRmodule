import { MENU_REPORT_COUNT, REPORTS } from './catalog.generated'
import type { ReportDef } from './types'

export { MENU_REPORT_COUNT, REPORTS }

const byName = new Map(REPORTS.map((r) => [r.name, r]))

export const reportByName = (name: string): ReportDef | undefined => byName.get(name)
