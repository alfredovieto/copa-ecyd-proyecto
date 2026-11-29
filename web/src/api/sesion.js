/**
 * Sesiones guardadas solo en esta pestaña (sessionStorage): se borran al cerrarla.
 *  - Panel: el JWT del usuario del comité.
 *  - Responsable: el id de su inscripción y su código de acceso.
 * Nada de esto viaja en la URL. Si el navegador bloquea el almacenamiento, se usa memoria.
 */
const CLAVE_PANEL = 'copa.panel.token'
const CLAVE_INSCRIPCION = 'copa.inscripcion'

const memoria = new Map()

function leer(clave) {
  try {
    return window.sessionStorage.getItem(clave)
  } catch {
    return memoria.get(clave) ?? null
  }
}

function escribir(clave, valor) {
  try {
    if (valor === null) window.sessionStorage.removeItem(clave)
    else window.sessionStorage.setItem(clave, valor)
  } catch {
    if (valor === null) memoria.delete(clave)
    else memoria.set(clave, valor)
  }
}

// ---- Panel (JWT) ----
const alExpirar = new Set()

export const obtenerToken = () => leer(CLAVE_PANEL)
export const guardarToken = (token) => escribir(CLAVE_PANEL, token)

/** Cierra la sesión del panel. `expirada` indica que la API la rechazó (401). */
export function cerrarSesionPanel({ expirada = false } = {}) {
  escribir(CLAVE_PANEL, null)
  if (expirada) alExpirar.forEach((fn) => fn())
}

/** Se ejecuta cuando la API rechaza el token (sesión vencida o inválida). */
export function alExpirarSesion(fn) {
  alExpirar.add(fn)
  return () => alExpirar.delete(fn)
}

// ---- Responsable (id + código de acceso) ----
export function obtenerInscripcionActual() {
  const valor = leer(CLAVE_INSCRIPCION)
  if (!valor) return null
  try {
    const { id, codigo } = JSON.parse(valor)
    return id && codigo ? { id, codigo } : null
  } catch {
    return null
  }
}

export const guardarInscripcionActual = ({ id, codigo }) => escribir(CLAVE_INSCRIPCION, JSON.stringify({ id, codigo }))
export const olvidarInscripcionActual = () => escribir(CLAVE_INSCRIPCION, null)
