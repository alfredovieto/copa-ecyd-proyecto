/**
 * Una función por endpoint de la API (PROYECTO.md §7).
 * Las del responsable toman su id y código de la sesión de la pestaña;
 * las del panel, el JWT guardado al iniciar sesión.
 */
import { solicitar } from './cliente'
import { guardarInscripcionActual, obtenerInscripcionActual, obtenerToken } from './sesion'

const panel = () => ({ token: obtenerToken() })

function responsable() {
  const actual = obtenerInscripcionActual()
  if (!actual) throw new Error('No hay una inscripción abierta en esta pestaña')
  return actual
}

const conArchivo = (archivo, extra = {}) => {
  const formulario = new FormData()
  for (const [clave, valor] of Object.entries(extra)) formulario.append(clave, valor)
  formulario.append('archivo', archivo, archivo.name)
  return formulario
}

// ---------- Público ----------
export const salud = () => solicitar('/health')
export const obtenerEdicionActiva = () => solicitar('/ediciones/activa').then((r) => r.edicion)

// ---------- Responsable ----------
/** Devuelve { inscripcion, codigoAcceso }: el código solo se recibe aquí, una vez. */
export const crearInscripcion = (datos) => solicitar('/inscripciones', { metodo: 'POST', cuerpo: datos })

/**
 * Entra a una inscripción solo con el código de acceso (BR-ACC-06).
 * Si es válido, guarda id + código en la pestaña y devuelve { id, estado }.
 */
export async function accederConCodigo(codigo) {
  const limpio = codigo.trim()
  const { inscripcion } = await solicitar('/inscripciones/acceso', { metodo: 'POST', cuerpo: { codigo: limpio } })
  guardarInscripcionActual({ id: inscripcion.id, codigo: limpio })
  return inscripcion
}

export function obtenerMiInscripcion() {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}`, { codigoAcceso: codigo }).then((r) => r.inscripcion)
}

export function agregarJugador(datos) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/jugadores`, { metodo: 'POST', cuerpo: datos, codigoAcceso: codigo }).then((r) => r.jugador)
}

export function editarJugador(jugadorId, datos) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/jugadores/${jugadorId}`, { metodo: 'PUT', cuerpo: datos, codigoAcceso: codigo }).then(
    (r) => r.jugador,
  )
}

export function eliminarJugador(jugadorId) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/jugadores/${jugadorId}`, { metodo: 'DELETE', codigoAcceso: codigo })
}

/** tipo: acta_nacimiento | curp | foto | responsiva */
export function subirDocumentoJugador(jugadorId, tipo, archivo) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/jugadores/${jugadorId}/documentos`, {
    metodo: 'POST',
    formulario: conArchivo(archivo, { tipo }),
    codigoAcceso: codigo,
  }).then((r) => r.documento)
}

export function subirIdentificacionDt(archivo) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/dt/documentos`, {
    metodo: 'POST',
    formulario: conArchivo(archivo),
    codigoAcceso: codigo,
  }).then((r) => r.documento)
}

export function enviarInscripcion(datos) {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/enviar`, { metodo: 'POST', cuerpo: datos, codigoAcceso: codigo }).then(
    (r) => r.inscripcion,
  )
}

export function simularPago() {
  const { id, codigo } = responsable()
  return solicitar(`/inscripciones/${id}/pago/simular`, { metodo: 'POST', codigoAcceso: codigo })
}

// ---------- Panel ----------
/** Devuelve { token, usuario }. */
export const iniciarSesion = (email, password) => solicitar('/auth/login', { metodo: 'POST', cuerpo: { email, password } })
export const obtenerUsuarioActual = () => solicitar('/auth/yo', panel()).then((r) => r.usuario)

export const obtenerDashboard = (anio) => solicitar('/admin/dashboard', { ...panel(), consulta: { anio } })

/** filtros: { estado?, categoria? } */
export const listarInscripciones = (filtros = {}) => solicitar('/admin/inscripciones', { ...panel(), consulta: filtros })

export const obtenerInscripcionPanel = (id) => solicitar(`/admin/inscripciones/${id}`, panel()).then((r) => r.inscripcion)

/** a: estado destino; motivo: obligatorio cuando la regla lo exige */
export const cambiarEstado = (id, a, motivo) =>
  solicitar(`/admin/inscripciones/${id}/transicion`, { metodo: 'POST', cuerpo: { a, motivo }, ...panel() }).then(
    (r) => r.inscripcion,
  )

/** Devuelve { url, expiraEnSegundos }: URL firmada de 5 minutos. */
export const obtenerUrlDocumento = (documentoId) => solicitar(`/admin/documentos/${documentoId}/url`, panel())

/** revision: { estado: 'aprobado' } o { estado: 'rechazado', motivoRechazo, comentarioRechazo? } */
export const revisarDocumento = (documentoId, revision) =>
  solicitar(`/admin/documentos/${documentoId}`, { metodo: 'PATCH', cuerpo: revision, ...panel() })
