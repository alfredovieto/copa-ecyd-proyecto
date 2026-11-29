const db = require('../config/db')
const AppError = require('../utils/AppError')
const { hashCodigoAcceso } = require('../utils/codigoAcceso')

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * BR-ACC-01/05: el responsable accede a SU inscripción con el código de acceso en el
 * encabezado `X-Codigo-Acceso`. El código nunca da acceso al panel ni a otra inscripción.
 * Deja la inscripción en req.inscripcion.
 */
const accesoInscripcion = async (req, res, next) => {
  const codigo = req.get('X-Codigo-Acceso')
  if (!codigo) {
    return next(new AppError(401, 'CODIGO_REQUERIDO', 'Se requiere el código de acceso de la inscripción'))
  }
  if (!UUID.test(req.params.id)) {
    return next(new AppError(404, 'INSCRIPCION_NO_ENCONTRADA', 'La inscripción no existe'))
  }

  const inscripcion = await db.consultarUno(
    `SELECT id, edicion_id, equipo_id, estado FROM inscripciones WHERE id = $1 AND codigo_acceso_hash = $2`,
    [req.params.id, hashCodigoAcceso(codigo)],
  )
  if (!inscripcion) {
    return next(new AppError(403, 'ACCESO_DENEGADO', 'El código de acceso no corresponde a esta inscripción'))
  }

  req.inscripcion = inscripcion
  next()
}

/** 404 si el parámetro de ruta no es un UUID (evita consultas con ids mal formados). */
const idValido = (parametro, codigo, mensaje) => (req, res, next) => {
  if (!UUID.test(req.params[parametro])) return next(new AppError(404, codigo, mensaje))
  next()
}

module.exports = { accesoInscripcion, idValido, UUID }
