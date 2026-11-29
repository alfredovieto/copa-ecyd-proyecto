const express = require('express')
const helmet = require('helmet')
const cors = require('cors')

const env = require('./config/env')
const { noEncontrado, manejarErrores } = require('./middleware/errores')

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',') }))
app.use(express.json({ limit: '1mb' }))

app.use('/api/health', require('./routes/health'))

app.use(noEncontrado)
app.use(manejarErrores)

module.exports = app
