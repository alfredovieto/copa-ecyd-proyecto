const { Router } = require('express')
const { rateLimit } = require('express-rate-limit')
const env = require('../config/env')
const validar = require('../middleware/validar')
const { autenticar } = require('../middleware/auth')
const { esquemaLogin } = require('../validators/auth')
const authController = require('../controllers/authController')
const AppError = require('../utils/AppError')

const router = Router()

// Límite de intentos de login por IP (protección contra fuerza bruta)
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_MAX_INTENTOS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  handler: (req, res, next) =>
    next(new AppError(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos de inicio de sesión. Intenta en 15 minutos.')),
})

router.post('/login', limiteLogin, validar(esquemaLogin), authController.login)
router.get('/yo', autenticar, authController.yo)

module.exports = router
