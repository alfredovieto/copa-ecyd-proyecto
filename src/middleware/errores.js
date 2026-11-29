const env = require('../config/env')
const AppError = require('../utils/AppError')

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
  let status = 500
  let codigo = 'ERROR_INTERNO'
  let mensaje = 'Ocurrió un error inesperado'
  let detalles

  if (err instanceof AppError) {
    status = err.status
    codigo = err.codigo
    mensaje = err.message
    detalles = err.detalles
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

module.exports = { noEncontrado, manejarErrores }
