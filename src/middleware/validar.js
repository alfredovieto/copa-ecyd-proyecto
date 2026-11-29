const AppError = require('../utils/AppError')

/**
 * Valida req.body contra un esquema de Zod. Si es válido, lo reemplaza por la versión
 * limpia (recortada, normalizada); si no, responde 400 con la lista de campos inválidos.
 */
const validar = (esquema) => (req, res, next) => {
  const resultado = esquema.safeParse(req.body ?? {})

  if (!resultado.success) {
    const detalles = resultado.error.issues.map((issue) => ({
      campo: issue.path.join('.') || '(cuerpo)',
      mensaje: issue.message,
    }))
    return next(new AppError(400, 'VALIDACION', 'Los datos enviados no son válidos', detalles))
  }

  req.body = resultado.data
  next()
}

module.exports = validar
