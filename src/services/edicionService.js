const db = require('../config/db')
const AppError = require('../utils/AppError')

/** Edición abierta más reciente, con sus categorías activas. */
const obtenerEdicionActiva = async (cliente) => {
  const edicion = await db.consultarUno(
    `SELECT id, nombre, anio, estado, inscripciones_abren, inscripciones_cierran, fecha_referencia_edad
       FROM ediciones
      WHERE estado = 'abierta'
      ORDER BY anio DESC
      LIMIT 1`,
    [],
    cliente,
  )
  if (!edicion) throw new AppError(404, 'SIN_EDICION_ABIERTA', 'No hay una edición con inscripciones abiertas')

  const categorias = await db.consultar(
    `SELECT id, nombre, codigo, rama, anio_nacimiento_desde, anio_nacimiento_hasta,
            min_jugadores, max_jugadores, precio_centavos, moneda
       FROM categorias
      WHERE edicion_id = $1 AND activa
      ORDER BY anio_nacimiento_desde DESC, nombre`,
    [edicion.id],
    cliente,
  )

  return { ...edicion, categorias }
}

/**
 * BR-CLOSE-01: fuera del periodo de inscripción no se crea, edita ni envía nada.
 */
const verificarInscripcionesAbiertas = (edicion, ahora = new Date()) => {
  if (edicion.estado !== 'abierta') {
    throw new AppError(409, 'INSCRIPCIONES_CERRADAS', 'Las inscripciones de esta edición están cerradas')
  }
  if (ahora < new Date(edicion.inscripcionesAbren)) {
    throw new AppError(409, 'INSCRIPCIONES_NO_INICIADAS', 'Las inscripciones todavía no abren')
  }
  if (ahora > new Date(edicion.inscripcionesCierran)) {
    throw new AppError(409, 'INSCRIPCIONES_CERRADAS', 'El periodo de inscripción ya cerró')
  }
}

/** Obtiene la edición por id (para validar el periodo de una inscripción existente). */
const obtenerEdicion = (id, cliente) =>
  db.consultarUno(
    `SELECT id, nombre, anio, estado, inscripciones_abren, inscripciones_cierran, fecha_referencia_edad
       FROM ediciones WHERE id = $1`,
    [id],
    cliente,
  )

module.exports = { obtenerEdicionActiva, verificarInscripcionesAbiertas, obtenerEdicion }
