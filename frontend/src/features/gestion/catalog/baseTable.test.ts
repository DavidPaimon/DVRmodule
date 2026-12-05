import { describe, expect, it } from 'vitest'
import type { EntityConfig } from '../engine/types'
import { catalogByMenuName } from './index'

/**
 * Tabla base de docs/analisis/42-delta-gestion-reportes-servidor-reglas.md §A.0 (entidad → guardado → obligatorios),
 * afinada con el código del espejo (los `checkVehiParam` de cada diálogo). Los nombres de campo son los del catálogo.
 * Regla: obligatorio = `tip` truthy (constructor B) o campo no exento de `checkParam` (constructor A).
 * Desviaciones deliberadas respecto a la tabla, con su evidencia:
 *  - Vehículo: `vehicleType` también es obligatorio (VehicleInfoNew.js:547, tip '*'); `dev1.devIDNO` = «al menos un dispositivo».
 *  - Región: la región superior solo es obligatoria para cuentas de policía con cookie de región (RegionInfoV9.js:108).
 *  - Empresa: en edición la cuenta (`accountID`) viene de la lista; solo se exige al crear.
 *  - Seguro/certificado/licencia/reparación: no son «todos los de required-area»; cada diálogo lista los suyos (checkVehiParam).
 */
interface Base { save: string; update?: string; rest?: boolean; required: string[] }

const BASE: Record<string, Base> = {
  AllVehicleInfo: { save: 'StandardVehicleAction_mergeVehicleNew', required: ['vehiIDNO', 'company.id', 'plateType', 'vehicleType', 'status', 'payBegin', 'speedLimit', 'gpsRetentionDay', 'dev1.devIDNO'] },
  AllDeviceInfo: { save: 'StandardDeviceAction_mergeDeviceNew', required: ['company.id', 'devIDNO', 'devType'] },
  AllSIMInfo: { save: 'StandardSIMCardInfoAction_mergeSIMInfo', required: ['cardNum', 'company.id', 'registrationTime', 'status'] },
  AllUserInfo: { save: 'StandardUserAction_mergeUserAccount', required: ['company.id', 'account', 'name', 'password', 'confirmPwd', 'roleId'] },
  AllRoleInfo: { save: 'StandardRoleAction_mergeUserRole', required: ['name', 'company.id', 'privilege'] },
  AllCompanyInfo: { save: 'StandardCompanyAction_mergeCompany', required: ['name', 'abbreviation', 'password'] },
  AllDriverInfo: { save: 'StandardDriverAction_mergeDriver', required: ['name', 'sex', 'company.id', 'birth', 'contact', 'cardNumber', 'jobNum', 'licenseNum'] },
  AllRegionInfoV9: { save: 'StandardRegionAction_mergeRegion', required: ['name', 'regionCode'] },
  AllSafeInfo: { save: 'StandardVehicleSafeAction_mergeVehicleSafeNew', required: ['vehiIdno', 'safeCom', 'agent', 'telephone', 'safeType', 'safeIdno', 'startTime', 'endTime', 'count'] },
  AllTransportCertificate: { save: 'StandardVehicleTransportAction_mergeVehicleTransportNew', required: ['vehiIdno', 'transportNumber', 'businessScope', 'reminderDays', 'startTime', 'endTime', 'assessmentExpiration'] },
  AllDrivingCertificate: { save: 'StandardVehicleTravelAction_mergeVehicleTravelNew', required: ['vehiIdno', 'travelNumber', 'natureOfUse', 'brandModelNumber', 'engineNumber', 'reminderDays', 'startTime', 'endTime'] },
  AllVehicleRepair: { save: 'StandardVehicleRepairAction_mergeVehicleRepair', required: ['vehiIdno', 'reminderDays', 'startTime', 'endTime', 'repairFee'] },
  AllUpkeepInfo: { save: 'upkeep_manage/merge', rest: true, required: ['vehiIdNo', 'upkeepMileage', 'upkeepDay', 'recentUpkeepMileage', 'recentUpkeepDay', 'remindDay'] },
  AnnouncementNotice: { save: 'StandardAnnouncementNoticeAction_addInfo', required: ['title', 'content'] },
  BannerManagement: { save: 'StandardBannerManagementAction_bannerOperat', required: ['position', 'sortNo'] },
  customMenuGroup: { save: 'custom/menu/insert', update: 'custom/menu/update', rest: true, required: ['groupName', 'groupValue'] },
}

/** Campos que exigen el formulario o su validación propia al crear (`required` o `validate` que rechaza el vacío). */
function requiredOnCreate(c: EntityConfig): string[] {
  return c.fields
    .filter((f) => !(f.only === 'edit') && (f.required === true || f.required === 'create' || (f.type === 'custom' && f.validate?.('', {}, 'create'))))
    .map((f) => f.name)
}

describe('catálogos de Gestión frente a la tabla base del análisis 42', () => {
  for (const [menuName, base] of Object.entries(BASE)) {
    const cfg = catalogByMenuName[menuName]
    it(`${menuName}: guardado y obligatorios`, () => {
      expect(cfg, `falta el catálogo ${menuName}`).toBeDefined()
      expect(cfg!.save?.action).toBe(base.save)
      expect(cfg!.save?.updateAction).toBe(base.update)
      expect(Boolean(cfg!.save?.rest)).toBe(Boolean(base.rest))
      expect(requiredOnCreate(cfg!).sort()).toEqual([...base.required].sort())
    })
  }

  it('mantenimientos: /maintenance/save|update, nunca merge (E.2) y el CRUD no usa rutas inexistentes (E.1)', () => {
    const used = Object.values(catalogByMenuName).flatMap((c) => [c.save?.action, c.save?.updateAction, c.list.action, c.find?.action].filter(Boolean))
    expect(used.filter((a) => /maintenance\/merge|loadVehicleRules/.test(String(a)))).toEqual([])
  })

  it('vehículo: parámetro vehicleRestoreVehicId (E.9) y módulo de vídeo en la relación', async () => {
    const q = await catalogByMenuName.AllVehicleInfo!.save!.query!({}, null, 'create')
    expect(q).toEqual({ vehicleRestoreVehicId: '' })
    const p = (await catalogByMenuName.AllVehicleInfo!.save!.build!({ vehiIDNO: 'A1', plateType: '2', 'company.id': '2', vehicleType: '0', status: '0', speedLimit: '0', gpsRetentionDay: '0', payBegin: '2026-12-01', 'dev1.devIDNO': '1', 'dev1.devType': '7', 'dev1.chnCount': '2', 'dev1.simCard': '' }, null, 'create', null)) as { relations: Array<{ module: number }> }
    expect(p.relations[0]?.module).toBe(1)
  })

  it('SIM: el vencimiento no se compara con el registro (E.6) y los campos de licencia del conductor son opcionales (E.3)', () => {
    expect(catalogByMenuName.AllSIMInfo!.check).toBeUndefined()
    const optional = ['licenseType', 'rushDate', 'startTime', 'validity', 'reminderDays']
    const drv = catalogByMenuName.AllDriverInfo!.fields
    for (const n of optional) expect(drv.find((f) => f.name === n)?.required, n).toBeFalsy()
  })
})
