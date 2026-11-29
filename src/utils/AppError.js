/**
 * Error de negocio o de petición con status HTTP y código estable.
 * Los services lanzan AppError; el middleware de errores lo convierte en respuesta.
 *
 *   throw new AppError(409, 'TRANSICION_INVALIDA', 'No se puede pasar de borrador a aprobada')
 */
class AppError extends Error {
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje)
    this.name = 'AppError'
    this.status = status
    this.codigo = codigo
    this.detalles = detalles
  }
}

module.exports = AppError
