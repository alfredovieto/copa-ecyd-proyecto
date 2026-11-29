/**
 * Antes de toda la suite: recrea el esquema de pruebas y aplica las migraciones.
 * Usa DATABASE_URL_TEST (con ?schema=test), nunca la base del demo.
 */
process.env.NODE_ENV = 'test'

module.exports = async () => {
  const { migrar } = require('../../db/migrar')
  await migrar({ reset: true, silencioso: true })
}
