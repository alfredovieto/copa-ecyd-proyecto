import { API_URL } from './config'
import { ApiError, MENSAJES, errorDeRespuesta } from './errores'
import { marcarPeticionLenta, terminarPeticionLenta } from './estadoServidor'
import { cerrarSesionPanel } from './sesion'

const ajustes = {
  lentoMs: 4000, // a partir de aquí se avisa "Despertando el servidor…"
  timeoutMs: 70000, // Render puede tardar hasta ~1 min en despertar
  reintentoMs: 1500, // espera antes del único reintento
}

/** Solo para pruebas: acorta los tiempos. */
export function configurarCliente(nuevos) {
  Object.assign(ajustes, nuevos)
}

const IDEMPOTENTES = new Set(['GET', 'PUT', 'DELETE'])
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Hace una petición a la API y devuelve el cuerpo ya interpretado (o null si es 204).
 * Si falla, lanza ApiError con un mensaje listo para mostrar.
 *
 * @param {string} ruta              p. ej. '/inscripciones/123'
 * @param {object} opciones
 * @param {string} [opciones.metodo] GET, POST, PUT, PATCH o DELETE
 * @param {object} [opciones.cuerpo] se envía como JSON
 * @param {FormData} [opciones.formulario] se envía como multipart/form-data (subida de archivos)
 * @param {object} [opciones.consulta] parámetros de la query string (se omiten los vacíos)
 * @param {string} [opciones.token]  JWT del panel → Authorization: Bearer
 * @param {string} [opciones.codigoAcceso] código del responsable → X-Codigo-Acceso
 */
export async function solicitar(ruta, opciones = {}) {
  const metodo = (opciones.metodo ?? 'GET').toUpperCase()
  // Un solo reintento, y solo en métodos idempotentes: un POST repetido podría duplicar datos.
  const intentos = IDEMPOTENTES.has(metodo) ? 2 : 1

  for (let intento = 1; ; intento += 1) {
    try {
      return await unIntento(ruta, metodo, opciones)
    } catch (error) {
      const transitorio = error.status === 0 || [502, 503, 504].includes(error.status)
      if (!transitorio || intento >= intentos || error.codigo === 'TIEMPO_AGOTADO') throw error
      await esperar(ajustes.reintentoMs)
    }
  }
}

async function unIntento(ruta, metodo, { cuerpo, formulario, consulta, token, codigoAcceso }) {
  const headers = { Accept: 'application/json' }
  let body
  if (formulario) {
    body = formulario // el navegador pone el Content-Type con su boundary
  } else if (cuerpo !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(cuerpo)
  }
  if (token) headers.Authorization = `Bearer ${token}`
  if (codigoAcceso) headers['X-Codigo-Acceso'] = codigoAcceso

  const controlador = new AbortController()
  const limite = setTimeout(() => controlador.abort(), ajustes.timeoutMs)
  let lenta = false
  const aviso = setTimeout(() => {
    lenta = true
    marcarPeticionLenta()
  }, ajustes.lentoMs)

  let respuesta
  try {
    respuesta = await fetch(construirUrl(ruta, consulta), { method: metodo, headers, body, signal: controlador.signal })
  } catch {
    const agotado = controlador.signal.aborted
    throw new ApiError({
      status: 0,
      codigo: agotado ? 'TIEMPO_AGOTADO' : 'SIN_CONEXION',
      mensaje: agotado ? MENSAJES.TIEMPO_AGOTADO : MENSAJES.SIN_CONEXION,
    })
  } finally {
    clearTimeout(limite)
    clearTimeout(aviso)
    if (lenta) terminarPeticionLenta()
  }

  if (respuesta.status === 204) return null
  const datos = await leerJson(respuesta)

  if (!respuesta.ok) {
    // Token vencido o inválido: se cierra la sesión del panel para volver al login.
    if (respuesta.status === 401 && token) cerrarSesionPanel({ expirada: true })
    throw errorDeRespuesta(respuesta.status, datos)
  }
  return datos
}

async function leerJson(respuesta) {
  try {
    return await respuesta.json()
  } catch {
    return null
  }
}

export function construirUrl(ruta, consulta) {
  const base = typeof window === 'undefined' ? undefined : window.location.origin
  const url = new URL(`${API_URL}${ruta}`, base)
  for (const [clave, valor] of Object.entries(consulta ?? {})) {
    if (valor !== undefined && valor !== null && valor !== '') url.searchParams.set(clave, valor)
  }
  return url.toString()
}
