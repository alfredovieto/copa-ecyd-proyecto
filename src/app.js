const express = require('express')
const helmet = require('helmet')
const cors = require('cors')

const env = require('./config/env')
const { origenesPermitidos } = require('./config/cors')
const { noEncontrado, manejarErrores } = require('./middleware/errores')

const app = express()

app.disable('x-powered-by')
// Render pone la API detrás de un proxy: así el límite de intentos usa la IP real
app.set('trust proxy', 1)
app.use(helmet())
app.use(cors({ origin: origenesPermitidos(env.CORS_ORIGIN) }))
app.use(express.json({ limit: '1mb' }))

app.use('/api/health', require('./routes/health'))
app.use('/api/auth', require('./routes/auth'))
app.use('/api/ediciones', require('./routes/ediciones'))
app.use('/api/inscripciones', require('./routes/inscripciones'))
app.use('/api/admin', require('./routes/admin'))

app.use(noEncontrado)
app.use(manejarErrores)

module.exports = app
