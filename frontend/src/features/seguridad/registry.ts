import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'
import { EVIDENCE_CATEGORY } from './alarmTypes'

/** Hojas del menú «safety» que resuelve el motor declarativo (ver screens/configs.tsx). */
export const ENGINE_NAMES = [
  'safeAlarmHandle',
  'safeAlarmAppeal',
  'safeAlarmAppealAudit',
  'comprehensiveSafeKeyAlarmReport',
  'safeAlarm_performance',
  'alarmFalsePositiveQuery',
  'ticketHandle',
  'ticketFile',
  'drivingBehavior-unknow',
  'safeAlarm-performance-driver',
  ...Object.keys(EVIDENCE_CATEGORY),
  'subiao-companyArm-report',
  'subiao-vehicleArm-report',
  'subiao-driverArm-report',
  'subiao-vehicleType-report',
  'Unreported_attachment_alarm',
  'Unalarmed_mileage_analysis',
  'subiao-driverGrade-report',
  'subiao-vehicleGrade-report',
  'subiao-companyGrade-report',
]

const entries: FeatureEntry[] = [
  { names: ['section:seguridad'], component: lazy(() => import('./screens/SeguridadHome')) },
  { names: ENGINE_NAMES, component: lazy(() => import('./screens/EngineScreen')) },
  { names: ['subiao-vehicleRiskPortrait', 'subiao-driverRiskPortrait', 'subiao-corporateRiskPortrait'], component: lazy(() => import('./screens/PortraitScreen')) },
  { names: ['subiao-companyConReport', 'subiao-companySafetyReport', 'subiao-vehicleSafetyReport', 'subiao-companyComplexReport'], component: lazy(() => import('./screens/SafetyReportScreen')) },
  { names: ['daily_rpt', 'weekly_rpt', 'monthly_rpt'], component: lazy(() => import('./screens/CustomReportScreen')) },
  { names: ['subiao-gradeStandard'], component: lazy(() => import('./screens/GradeStandardScreen')) },
]

export default entries
