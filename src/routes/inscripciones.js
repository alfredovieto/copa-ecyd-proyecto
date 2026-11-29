const { Router } = require('express')
const validar = require('../middleware/validar')
const { accesoInscripcion, idValido } = require('../middleware/accesoInscripcion')
const { esquemaCrearInscripcion } = require('../validators/inscripciones')
const { esquemaJugador } = require('../validators/jugadores')
const controller = require('../controllers/inscripcionesController')
const jugadores = require('../controllers/jugadoresController')

const router = Router()
const jugadorValido = idValido('jugadorId', 'JUGADOR_NO_ENCONTRADO', 'El jugador no pertenece a esta inscripción')

router.post('/', validar(esquemaCrearInscripcion), controller.crear)
router.get('/:id', accesoInscripcion, controller.detalle)

// Jugadores (solo el responsable, con su código de acceso)
router.post('/:id/jugadores', accesoInscripcion, validar(esquemaJugador), jugadores.agregar)
router.put('/:id/jugadores/:jugadorId', accesoInscripcion, jugadorValido, validar(esquemaJugador), jugadores.editar)
router.delete('/:id/jugadores/:jugadorId', accesoInscripcion, jugadorValido, jugadores.eliminar)

module.exports = router
