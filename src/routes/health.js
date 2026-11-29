const { Router } = require('express')
const db = require('../config/db')

const router = Router()

router.get('/', async (req, res) => {
  let baseDeDatos = 'ok'
  try {
    await db.consultar('SELECT 1')
  } catch {
    baseDeDatos = 'sin_conexion'
  }

  res.status(baseDeDatos === 'ok' ? 200 : 503).json({
    estado: baseDeDatos === 'ok' ? 'ok' : 'degradado',
    servicio: 'copa-ecyd-api',
    baseDeDatos,
    fecha: new Date().toISOString(),
  })
})

module.exports = router
