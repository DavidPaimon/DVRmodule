import { ApiError } from '../../shared/api/ApiError'
import { cmsPost } from './api'
import { md5 } from './md5'

export const STRONG_RE = /^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^a-zA-Z]).{8,16}$/

export interface PasswordForm {
  oldPwd: string
  pwd1: string
  pwd2: string
}
export type PasswordErrors = Partial<Record<keyof PasswordForm, string>>

/** Reglas del CMS: 4-16 caracteres; 8-16 con mayúscula, minúscula, número y símbolo si la cuenta exige clave fuerte. */
export function validatePassword(f: PasswordForm, strong: boolean): PasswordErrors {
  const e: PasswordErrors = {}
  if (!f.oldPwd) e.oldPwd = 'Escribe tu contraseña actual.'
  if (!f.pwd1) e.pwd1 = 'Escribe la nueva contraseña.'
  else if (/\s/.test(f.pwd1)) e.pwd1 = 'La contraseña no puede tener espacios.'
  else if (strong && !STRONG_RE.test(f.pwd1))
    e.pwd1 = 'Usa de 8 a 16 caracteres con mayúscula, minúscula, número y un símbolo.'
  else if (!strong && (f.pwd1.length < 4 || f.pwd1.length > 16)) e.pwd1 = 'Usa de 4 a 16 caracteres.'
  if (!e.pwd1 && f.pwd1 === f.oldPwd) e.pwd1 = 'La nueva contraseña debe ser distinta de la actual.'
  if (!f.pwd2) e.pwd2 = 'Confirma la nueva contraseña.'
  else if (f.pwd2 !== f.pwd1) e.pwd2 = 'Las contraseñas no coinciden.'
  return e
}

/** Mensaje claro por código `result` del CMS (ver docs/analisis/10-login-shell.md, 0.2 y 10.1). */
export function passwordErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const r = e.details.cmsResult
    if (r === 82) return 'La contraseña actual es incorrecta.'
    if (r === 81 || r === 83) return 'No se encontró la cuenta.'
    if (r === 2) return 'No tienes permiso para cambiar la contraseña.'
    if (r === 3) return 'La contraseña no cumple las reglas del servidor.'
    if (e.isNetwork) return `${e.message} No se sabe si el cambio se aplicó: revisa antes de reintentar.`
    return e.message
  }
  return 'No se pudo cambiar la contraseña.'
}

/** El CMS recibe los hashes en la query (su contrato). `ignoreCase` = flag `ignoreLetterCase`. */
export function changePassword(f: PasswordForm, userId: string | number, ignoreCase: boolean) {
  const h = (s: string) => md5(ignoreCase ? s.toLowerCase() : s)
  return cmsPost<{ result?: number }>('StandardLoginAction_changePassword', {
    super: 0,
    id: userId,
    encryptPwd: h(f.pwd1),
    oldPwd: h(f.oldPwd),
  })
}
