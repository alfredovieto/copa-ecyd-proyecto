const AppError = require('../utils/AppError')
const { verificarToken } = require('../services/authService')

/**
 * Exige un JWT válido en `Authorization: Bearer <token>`.
 * Deja el usuario autenticado en req.usuario.
 */
const autenticar = async (req, res, next) => {
  const encabezado = req.headers.authorization ?? ''
  const [esquema, token] = encabezado.split(' ')

  if (esquema !== 'Bearer' || !token) {
    return next(new AppError(401, 'TOKEN_REQUERIDO', 'Se requiere iniciar sesión'))
  }

  req.usuario = await verificarToken(token)
  next()
}

/**
 * Restringe una ruta a ciertos roles. Úsalo después de `autenticar`.
 *   router.post('/x', autenticar, permitir('registro', 'admin_tecnico'), controlador)
 */
const permitir =
  (...roles) =>
  (req, res, next) => {
    if (!req.usuario) return next(new AppError(401, 'TOKEN_REQUERIDO', 'Se requiere iniciar sesión'))
    if (!roles.includes(req.usuario.rol)) {
      return next(new AppError(403, 'SIN_PERMISO', 'Tu rol no tiene permiso para esta acción'))
    }
    next()
  }

module.exports = { autenticar, permitir }
