const { Router } = require('express')
const { autenticar, permitir } = require('../middleware/auth')
const { idValido } = require('../middleware/accesoInscripcion')
const validar = require('../middleware/validar')
const { esquemaTransicion, esquemaRevisionDocumento } = require('../validators/admin')
const documentos = require('../controllers/documentosController')
const admin = require('../controllers/adminController')

/**
 * Panel administrativo: todas las rutas exigen sesión (JWT) y cada una declara sus roles
 * (matriz de permisos en PROYECTO.md §2).
 */
const router = Router()
router.use(autenticar)

const TODOS = ['admin_tecnico', 'registro', 'coordinacion', 'finanzas']
const REVISORES = ['registro', 'admin_tecnico']

const inscripcionValida = idValido('id', 'INSCRIPCION_NO_ENCONTRADA', 'La inscripción no existe')
const documentoValido = idValido('id', 'DOCUMENTO_NO_ENCONTRADO', 'El documento no existe')

// Dashboard
router.get('/dashboard', permitir(...TODOS), admin.dashboard)

// Inscripciones
router.get('/inscripciones', permitir(...TODOS), admin.listar)
router.get('/inscripciones/:id', inscripcionValida, permitir(...TODOS), admin.detalle)
router.post(
  '/inscripciones/:id/transicion',
  inscripcionValida,
  permitir(...REVISORES),
  validar(esquemaTransicion),
  admin.transicion,
)

// Documentos
router.get('/documentos/:id/url', documentoValido, permitir(...REVISORES), documentos.urlFirmada)
router.patch(
  '/documentos/:id',
  documentoValido,
  permitir(...REVISORES),
  validar(esquemaRevisionDocumento),
  admin.revisarDocumento,
)

module.exports = router
