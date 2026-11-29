const { Router } = require('express')
const validar = require('../middleware/validar')
const { accesoInscripcion } = require('../middleware/accesoInscripcion')
const { esquemaCrearInscripcion } = require('../validators/inscripciones')
const controller = require('../controllers/inscripcionesController')

const router = Router()

router.post('/', validar(esquemaCrearInscripcion), controller.crear)
router.get('/:id', accesoInscripcion, controller.detalle)

module.exports = router
