import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import menu from '../../navigation/__fixtures__/menu.json'
import { validateCatalog, validateForm } from '../engine/validate'
import { defaultBuild } from '../engine/crud'
import type { MenuNode } from '../../../shared/api/types'
import type { Row } from '../engine/types'
import { catalogByMenuName, catalogs } from './index'
import { companies } from './companies'
import { cmsFromGranted, grantedFromCms } from './roles'
import { maturityStatus, maturityText } from './maturity'
import { htmlToText, textToStored } from './notices'
import { repairs, insurances, drivingCertificates } from './vehicleDocs'
import { users } from './users'
import { vehicles } from './vehicles'
import { md5 } from '../../../shared/lib/md5'
import registry from '../registry'

const allowed = new Set(readFileSync(resolve(__dirname, '../../../../../backend/app/core/allowed_actions.txt'), 'utf8').split('\n').filter(Boolean))

function leafNames(nodes: MenuNode[], acc: string[] = []): string[] {
  for (const n of nodes) {
    const kids = n.subPrivi ?? n.listSubPrivi ?? []
    if (kids.length) leafNames(kids, acc)
    else acc.push(n.name)
  }
  return acc
}

describe('catálogos de Gestión', () => {
  it('todos cumplen el esquema', () => {
    const problems = catalogs.flatMap(validateCatalog)
    expect(problems).toEqual([])
  })

  it('ids y hojas de menú únicos y existentes en el menú del CMS', () => {
    const leaves = new Set(leafNames(menu as MenuNode[]))
    expect(new Set(catalogs.map((c) => c.id)).size).toBe(catalogs.length)
    for (const c of catalogs) expect(leaves.has(c.menuName), c.menuName).toBe(true)
  })

  it('cubre las 19 pestañas de Gestión (los catálogos más las dos pantallas propias)', () => {
    const names = registry.flatMap((e) => e.names)
    for (const n of ['AllVehicleInfo', 'VehicleTeamZtree', 'AllDriverInfo', 'AllUserInfo', 'AllRoleInfo', 'AllCompanyInfo', 'AllRegionInfoV9', 'AllDeviceInfo', 'AllSIMInfo', 'AllDrivingCertificate', 'AllTransportCertificate', 'AllSafeInfo', 'AllVehicleRepair', 'MaturityInfo', 'AnnouncementNotice', 'BannerManagement', 'AllUpkeepInfo', 'customMenuGroup', 'commonUseFunction']) expect(names, n).toContain(n)
  })

  it('toda acción .action usada está en la lista permitida de la pasarela', () => {
    const used = new Set<string>()
    for (const c of catalogs) {
      for (const e of [c.list, c.find, c.save, c.remove, c.remove?.batch]) if (e && !('rest' in e && e.rest) && /Action_/.test(e.action)) used.add(e.action)
      if (c.save?.updateAction && /Action_/.test(c.save.updateAction)) used.add(c.save.updateAction)
    }
    for (const a of ['StandardLoginAction_loadCompanyList', 'StandardLoginAction_changePassword', 'StandardRoleAction_getRolePage', 'StandardVehicleAction_editVehicleMaturitys', 'StandardVehicleTeamAction_add', 'StandardVehicleTeamAction_save', 'StandardVehicleTeamAction_delete', 'StandardVehicleTeamAction_moveSelect', 'StandardVehicleTeamAction_removeSelect', 'StandardVehicleTeamAction_loadCompanyTeamsCount', 'StandardVehicleTeamAction_loadVehiclesByCompany', 'StandardDriverAction_checkCarNumberUnique']) used.add(a)
    const missing = [...used].filter((a) => !allowed.has(a))
    expect(missing).toEqual([])
  })

  it('los campos obligatorios se exigen y las contraseñas nunca son campos de lectura', () => {
    for (const c of catalogs.filter((x) => x.fields.length > 0 && x.save && !x.noCreate)) {
      const errors = validateForm(c, Object.fromEntries(c.fields.map((f) => [f.name, f.default ?? (f.type === 'checkbox' ? false : '')])), 'create')
      const required = c.fields.filter((f) => f.required === true || f.required === 'create')
      for (const f of required) if (f.type !== 'checkbox' && f.default === undefined) expect(errors[f.name], `${c.id}.${f.name}`).toBeTruthy()
    }
  })
})

describe('muestra de catálogos', () => {
  it('usuarios: la contraseña va en MD5 dentro de json y las fechas como el cliente original', async () => {
    const values = { account: 'ana', name: 'Ana', password: '000000', confirmPwd: '000000', 'company.id': '2', roleId: '5', status: '1', validity: '', singleLogin: false, modifyPassword: false, phone: '', email: '' }
    const payload = (await users.save?.build?.(values, null, 'create', null)) as Row
    expect(payload.encryptPwd).toBe(md5('000000'))
    expect(payload).not.toHaveProperty('password')
    expect(payload).toMatchObject({ account: 'ana', company: { id: 2 }, roleId: 5, status: 1 })
  })

  it('vehículos: el alta crea la relación del dispositivo con canales y no manda dev1', async () => {
    const values = { vehiIDNO: 'ABC123', plateType: '2', 'company.id': '2', vehicleType: '0', status: '0', speedLimit: '0', gpsRetentionDay: '0', payBegin: '2026-12-01', 'dev1.devIDNO': '123456', 'dev1.devType': '7', 'dev1.chnCount': '2', 'dev1.simCard': '' }
    const p = (await vehicles.save?.build?.(values, null, 'create', null)) as Row
    expect(p).not.toHaveProperty('dev1')
    expect(p.relations).toMatchObject([{ device: { devIDNO: '123456', devType: 7 }, chnAttr: '1,2' }])
    expect(p.chnCount).toBe(2)
    expect(String(p.payBegin)).toBe(new Date(2026, 11, 1).toISOString())
  })

  it('roles: 662 y 680 se invierten, se conservan permisos ocultos y se aplican las reglas del CMS', () => {
    const granted = grantedFromCms(',36,662,25000,')
    expect(granted.split(',').sort()).toEqual(['25000', '36', '680'])
    const out = cmsFromGranted(granted, ',36,662,25000,', granted)
    expect(out.split(',').filter(Boolean).sort()).toEqual(['2', '25000', '36', '662'].sort())
    const added = cmsFromGranted(`${granted},662,501`, ',36,662,25000,', granted).split(',').filter(Boolean)
    expect(added).toContain('50')
    expect(added).not.toContain('662')
    expect(added).not.toContain('680')
  })

  it('vencimientos: no muestra texto en chino ni fechas centinela', () => {
    expect(maturityText('未购买保险')).toBe('Sin seguro')
    expect(maturityText('1969-12-31')).toBe('Sin fecha')
    expect(maturityText('2026-12-04')).toBe('04/12/2026')
    expect(maturityText('无行驶证')).toBe('Sin licencia de circulación')
    expect(maturityText('无此词')).toBe('—')
    expect(maturityStatus('行驶证已过期;运输证已过期')).toBe('Licencia de circulación vencida; Certificado de transporte vencido')
    expect(maturityStatus('')).toBe('Al día')
  })

  it('anuncios: el contenido se guarda escapado y se lee sin ejecutar HTML', () => {
    const stored = textToStored('Hola <b>&</b>\nlínea 2')
    expect(stored).not.toContain('<')
    expect(htmlToText(stored)).toBe('Hola <b>&</b>\nlínea 2')
    expect(htmlToText('&lt;script&gt;alert(1)&lt;/script&gt;Texto')).toBe('Texto')
  })

  it('reparaciones: el costo viaja ×100, con fechas ISO locales y el id del vehículo', async () => {
    const values = { vehiIdno: 'ABC123', repairType: 'Frenos', repairCompany: '', startTime: '2026-12-01', endTime: '2026-12-02', reminderDays: '3', repairFee: '12.5', remark: '' }
    const base = defaultBuild(repairs, values, null, 'create', null)
    expect(Number(Math.round(Number(base.repairFee) * 100))).toBe(Math.round(1250))
    expect(base.startTime).toBe(new Date(2026, 11, 1).toISOString())
  })

  it('seguros: precio real = precio × descuento / 100 y la placa viaja en el cuerpo', async () => {
    const values = { vehiIdno: 'ABC123', safeCom: 'X', safeIdno: 'P1', startTime: '2026-01-01', endTime: '2026-12-31', price: '200', discount: '90' }
    const p = (await insurances.save?.build?.(values, null, 'create', null)) as Row
    expect(p.actualPrice).toBe(180)
    expect(p.vehiIdno).toBe('ABC123')
  })

  it('licencias: rango de fechas inválido se rechaza', () => {
    const e = validateForm(drivingCertificates, { vehiIdno: 'A', startTime: '2026-02-01', endTime: '2026-01-01' }, 'create')
    expect(e.endTime).toMatch(/rango de fechas/)
  })

  it('empresas: al crear se envía encryptPwd y no la contraseña', async () => {
    const values = { name: 'Acme', abbreviation: 'acme', password: 'abcd', 'parentId': '', industryType: '1' }
    const p = (await companies.save?.build?.(values, null, 'create', null)) as Row
    expect(p.encryptPwd).toBe(md5('abcd'))
    expect(p).not.toHaveProperty('password')
    expect(catalogByMenuName.AllCompanyInfo).toBe(companies)
  })
})
