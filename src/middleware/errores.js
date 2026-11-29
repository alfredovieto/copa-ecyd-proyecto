const env = require('../config/env')
const AppError = require('../utils/AppError')

/**
 * Restricciones de la base que se traducen a mensajes de negocio.
 * Si la API no lo detectó antes, la base lo bloquea y aquí se explica.
 */
const RESTRICCIONES = {
  equipos_nombre_uq: [409, 'EQUIPO_DUPLICADO', 'Ya existe un equipo con ese nombre en esta categoría'],
  jugadores_curp_uq: [409, 'CURP_DUPLICADA', 'Esa CURP ya está registrada en otro equipo de esta edición'],
  jugadores_curp_formato_ck: [422, 'CURP_INVALIDA', 'La CURP no tiene un formato válido'],
  miembros_equipo_rol_uq: [409, 'ROL_DUPLICADO', 'El equipo ya tiene asignado ese rol'],
  documentos_vigente_jugador_uq: [409, 'DOCUMENTO_DUPLICADO', 'Ya hay un documento vigente de ese tipo'],
  documentos_vigente_adulto_uq: [409, 'DOCUMENTO_DUPLICADO', 'Ya hay un documento vigente de ese tipo'],
}

/** Convierte errores conocidos de PostgreSQL en AppError; devuelve null si no lo reconoce. */
const traducirErrorPostgres = (err) => {
  if (err.code === '23505' || err.code === '23514') {
    const conocida = RESTRICCIONES[err.constraint]
    if (conocida) return new AppError(...conocida)
    if (err.code === '23505') return new AppError(409, 'DUPLICADO', 'El registro ya existe')
    return new AppError(422, 'RESTRICCION_INCUMPLIDA', 'Los datos no cumplen una regla del sistema')
  }
  if (err.code === '22P02') return new AppError(400, 'VALOR_INVALIDO', 'Uno de los valores enviados no es válido')
  return null
}

/**
 * Ruta inexistente → 404 con el formato estándar de error.
 */
const noEncontrado = (req, res, next) => {
  next(new AppError(404, 'RUTA_NO_ENCONTRADA', `No existe ${req.method} ${req.originalUrl}`))
}

/**
 * Manejador único de errores. Toda respuesta de error tiene la forma:
 *   { "error": { "codigo": "...", "mensaje": "...", "detalles"?: ... } }
 * En producción nunca se devuelve el stack.
 */
// eslint-disable-next-line no-unused-vars
const manejarErrores = (err, req, res, next) => {
  const error = err instanceof AppError ? err : traducirErrorPostgres(err)

  let status = 500
  let codigo = 'ERROR_INTERNO'
  let mensaje = 'Ocurrió un error inesperado'
  let detalles

  if (error) {
    status = error.status
    codigo = error.codigo
    mensaje = error.message
    detalles = error.detalles
  } else if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      status = 422
      codigo = 'ARCHIVO_MUY_GRANDE'
      mensaje = 'El archivo excede el máximo de 10 MB'
    } else {
      status = 400
      codigo = 'ARCHIVO_INVALIDO'
      mensaje = 'Envía un solo archivo en el campo "archivo"'
    }
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    codigo = 'JSON_INVALIDO'
    mensaje = 'El cuerpo de la petición no es JSON válido'
  }

  if (status >= 500 && env.NODE_ENV !== 'test') {
    console.error(err)
  }

  const cuerpo = { error: { codigo, mensaje } }
  if (detalles !== undefined) cuerpo.error.detalles = detalles
  if (env.NODE_ENV === 'development' && status >= 500) cuerpo.error.stack = err.stack

  res.status(status).json(cuerpo)
}

module.exports = { noEncontrado, manejarErrores, traducirErrorPostgres }
