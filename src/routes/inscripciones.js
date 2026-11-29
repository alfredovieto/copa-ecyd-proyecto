const { Router } = require('express')
const validar = require('../middleware/validar')
const { accesoInscripcion, idValido } = require('../middleware/accesoInscripcion')
const { esquemaCrearInscripcion, esquemaEnviar } = require('../validators/inscripciones')
const { esquemaJugador, esquemaTipoDocumento } = require('../validators/jugadores')
const { subirUnArchivo } = require('../middleware/upload')
const controller = require('../controllers/inscripcionesController')
const jugadores = require('../controllers/jugadoresController')
const documentos = require('../controllers/documentosController')

const router = Router()
const jugadorValido = idValido('jugadorId', 'JUGADOR_NO_ENCONTRADO', 'El jugador no pertenece a esta inscripción')

router.post('/', validar(esquemaCrearInscripcion), controller.crear)
router.get('/:id', accesoInscripcion, controller.detalle)
router.post('/:id/enviar', accesoInscripcion, validar(esquemaEnviar), controller.enviar)
router.post('/:id/pago/simular', accesoInscripcion, controller.pagar)

// Jugadores (solo el responsable, con su código de acceso)
router.post('/:id/jugadores', accesoInscripcion, validar(esquemaJugador), jugadores.agregar)
router.put('/:id/jugadores/:jugadorId', accesoInscripcion, jugadorValido, validar(esquemaJugador), jugadores.editar)
router.delete('/:id/jugadores/:jugadorId', accesoInscripcion, jugadorValido, jugadores.eliminar)

// Documentos (multipart/form-data, campo "archivo")
router.post(
  '/:id/jugadores/:jugadorId/documentos',
  accesoInscripcion,
  jugadorValido,
  subirUnArchivo,
  validar(esquemaTipoDocumento),
  documentos.subirDeJugador,
)
router.post('/:id/dt/documentos', accesoInscripcion, subirUnArchivo, documentos.subirDeDt)

module.exports = router
