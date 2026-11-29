const { Router } = require('express')
const { autenticar, permitir } = require('../middleware/auth')
const { idValido } = require('../middleware/accesoInscripcion')
const documentos = require('../controllers/documentosController')

/**
 * Panel administrativo: todas las rutas exigen sesión (JWT) y cada una declara sus roles.
 */
const router = Router()
router.use(autenticar)

const documentoValido = idValido('id', 'DOCUMENTO_NO_ENCONTRADO', 'El documento no existe')

router.get('/documentos/:id/url', documentoValido, permitir('registro', 'admin_tecnico'), documentos.urlFirmada)

module.exports = router
