/**
 * Error de la API ya traducido para la interfaz.
 * La API responde siempre { error: { codigo, mensaje, detalles? } } (README → Formato de errores).
 */
export class ApiError extends Error {
  constructor({ status, codigo, mensaje, detalles }) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
    this.codigo = codigo
    this.detalles = detalles
    /** Errores de validación por campo: { 'equipo.nombre': 'El nombre del equipo es obligatorio' } */
    this.campos = camposDeError(detalles)
  }

  get esValidacion() {
    return this.status === 400 && Object.keys(this.campos).length > 0
  }
}

export const MENSAJES = {
  SIN_CONEXION: 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.',
  TIEMPO_AGOTADO: 'El servidor tardó demasiado en responder. Intenta de nuevo en unos momentos.',
  ERROR_SERVIDOR: 'Ocurrió un error en el servidor. Intenta de nuevo en unos momentos.',
  RESPUESTA_INVALIDA: 'El servidor respondió de forma inesperada. Intenta de nuevo.',
}

/** Convierte la lista de detalles de validación (400) en un mapa campo → mensaje. */
export function camposDeError(detalles) {
  if (!Array.isArray(detalles)) return {}
  const campos = {}
  for (const d of detalles) {
    if (d && typeof d.campo === 'string' && typeof d.mensaje === 'string' && !(d.campo in campos)) {
      campos[d.campo] = d.mensaje
    }
  }
  return campos
}

/**
 * Crea el ApiError a partir de una respuesta no exitosa.
 * Los 5xx nunca muestran el mensaje del servidor: la persona recibe uno genérico.
 */
export function errorDeRespuesta(status, cuerpo) {
  const error = cuerpo && typeof cuerpo === 'object' ? cuerpo.error : undefined

  if (status >= 500) {
    return new ApiError({ status, codigo: error?.codigo ?? 'ERROR_SERVIDOR', mensaje: MENSAJES.ERROR_SERVIDOR })
  }
  if (!error || typeof error.mensaje !== 'string') {
    return new ApiError({ status, codigo: 'RESPUESTA_INVALIDA', mensaje: MENSAJES.RESPUESTA_INVALIDA })
  }
  return new ApiError({ status, codigo: error.codigo, mensaje: error.mensaje, detalles: error.detalles })
}
