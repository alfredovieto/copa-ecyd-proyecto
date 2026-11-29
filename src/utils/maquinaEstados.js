const AppError = require('./AppError')

/**
 * Máquina de estados de la inscripción (PROYECTO.md §5). Única fuente de verdad:
 * una transición que no está en esta tabla no existe.
 *
 *  actor: 'responsable' (con su código de acceso) o 'panel' (usuarios con JWT)
 *  roles: roles del panel que pueden ejecutarla
 *  motivo: si exige un motivo escrito
 */
const ADMIN = 'admin_tecnico'
const REGISTRO = 'registro'

const TRANSICIONES = [
  // Responsable
  { de: 'borrador', a: 'enviada', actor: 'responsable' },
  { de: 'cambios_solicitados', a: 'enviada', actor: 'responsable' },

  // Panel
  { de: 'enviada', a: 'en_revision', actor: 'panel', roles: [REGISTRO, ADMIN] },
  { de: 'enviada', a: 'cambios_solicitados', actor: 'panel', roles: [REGISTRO, ADMIN], motivo: true },
  { de: 'en_revision', a: 'aprobada', actor: 'panel', roles: [REGISTRO, ADMIN] },
  { de: 'en_revision', a: 'rechazada', actor: 'panel', roles: [REGISTRO, ADMIN], motivo: true },
  { de: 'en_revision', a: 'cambios_solicitados', actor: 'panel', roles: [REGISTRO, ADMIN], motivo: true },
  { de: 'aprobada', a: 'cambios_solicitados', actor: 'panel', roles: [REGISTRO, ADMIN], motivo: true },
  { de: 'aprobada', a: 'cancelada', actor: 'panel', roles: [ADMIN], motivo: true },
  { de: 'rechazada', a: 'en_revision', actor: 'panel', roles: [ADMIN], motivo: true },
  { de: 'enviada', a: 'cancelada', actor: 'panel', roles: [ADMIN], motivo: true },
  { de: 'en_revision', a: 'cancelada', actor: 'panel', roles: [ADMIN], motivo: true },
  { de: 'cambios_solicitados', a: 'cancelada', actor: 'panel', roles: [ADMIN], motivo: true },
]

const ESTADOS = ['borrador', 'enviada', 'en_revision', 'cambios_solicitados', 'aprobada', 'rechazada', 'cancelada']

const buscarTransicion = (de, a, actor) => TRANSICIONES.find((t) => t.de === de && t.a === a && t.actor === actor)

/**
 * Valida una transición pedida desde el panel. Lanza:
 *  409 TRANSICION_INVALIDA si no existe, 403 SIN_PERMISO si el rol no puede, 400 MOTIVO_REQUERIDO.
 */
const verificarTransicionPanel = ({ de, a, rol, motivo }) => {
  const transicion = buscarTransicion(de, a, 'panel')
  if (!transicion) {
    throw new AppError(409, 'TRANSICION_INVALIDA', `No se puede pasar de "${de}" a "${a}"`)
  }
  if (!transicion.roles.includes(rol)) {
    throw new AppError(403, 'SIN_PERMISO', `Tu rol no puede pasar una inscripción de "${de}" a "${a}"`)
  }
  if (transicion.motivo && !motivo?.trim()) {
    throw new AppError(400, 'MOTIVO_REQUERIDO', `Pasar a "${a}" exige escribir el motivo`)
  }
  return transicion
}

/** Destinos posibles desde un estado para un rol del panel (para mostrarle al usuario qué puede hacer). */
const accionesDisponibles = (de, rol) =>
  TRANSICIONES.filter((t) => t.actor === 'panel' && t.de === de && t.roles.includes(rol)).map((t) => ({
    a: t.a,
    requiereMotivo: Boolean(t.motivo),
  }))

module.exports = { TRANSICIONES, ESTADOS, buscarTransicion, verificarTransicionPanel, accionesDisponibles }
