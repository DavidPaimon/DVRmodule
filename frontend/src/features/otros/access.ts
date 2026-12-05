import type { AccessCtx } from '../gestion/engine/types'

/**
 * Restricciones de la hoja de ruta electrónica (`isZSY*` del cliente original): una persona con gestión de departamento (667)
 * pero sin el privilegio concreto queda en modo restringido. Es solo comodidad de interfaz; el CMS decide al final.
 */
const restricted = (privilege: number) => (ctx: AccessCtx) => !ctx.admin && !ctx.has(privilege) && ctx.has(667)

/** Sin permiso de «solicitar vehículo» (665): no crea ni borra solicitudes. */
export const noRequestRole = restricted(665)
/** Sin permiso de «despachar» (666): solo ve el despacho. */
export const noDispatchRole = restricted(666)
/** Sin permiso de «aprobar» (668): no ve los contadores globales. */
export const noApprovalRole = restricted(668)
/** Las cuentas administradora y maestra no aprueban (regla del cliente original). */
export const isAdminAccount = (ctx: AccessCtx) => ctx.admin
