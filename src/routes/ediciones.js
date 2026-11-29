const { Router } = require('express')
const controller = require('../controllers/inscripcionesController')

const router = Router()

router.get('/activa', controller.edicionActiva)

module.exports = router
