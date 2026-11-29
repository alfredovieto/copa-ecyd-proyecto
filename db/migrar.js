/**
 * Aplica en orden las migraciones pendientes de db/migraciones/*.sql.
 * Cada archivo corre en su propia transacción y queda registrado en la tabla `migraciones`.
 *
 *   npm run db:migrate          → base de desarrollo / producción (usa DIRECT_URL o DATABASE_URL)
 *   NODE_ENV=test node db/migrar.js --reset   → borra y recrea el esquema de pruebas
 */
const fs = require('node:fs')
const path = require('node:path')
const { Client } = require('pg')
const env = require('../src/config/env')
const { prepararConexion } = require('../src/config/db')

const CARPETA = path.join(__dirname, 'migraciones')

const urlMigraciones = () => {
  if (env.NODE_ENV === 'test') return env.DATABASE_URL_TEST
  return env.DIRECT_URL || env.DATABASE_URL
}

const migrar = async ({ reset = false, silencioso = false } = {}) => {
  const url = urlMigraciones()
  if (!url) throw new Error('Falta DIRECT_URL / DATABASE_URL (o DATABASE_URL_TEST en pruebas)')

  const { connectionString, schema } = prepararConexion(url)
  const esquema = schema || 'public'
  const local = /localhost|127\.0\.0\.1/.test(connectionString)
  const cliente = new Client({ connectionString, ssl: local ? false : { rejectUnauthorized: false } })
  const log = (...m) => !silencioso && console.log(...m)

  await cliente.connect()
  try {
    if (reset) {
      if (esquema === 'public') throw new Error('--reset solo se permite sobre un esquema de pruebas')
      await cliente.query(`DROP SCHEMA IF EXISTS ${esquema} CASCADE`)
    }
    await cliente.query(`CREATE SCHEMA IF NOT EXISTS ${esquema}`)
    await cliente.query(`SET search_path TO ${esquema}, public`)
    await cliente.query(`
      CREATE TABLE IF NOT EXISTS migraciones (
        nombre      text PRIMARY KEY,
        aplicada_en timestamptz NOT NULL DEFAULT now()
      )`)
    await cliente.query('ALTER TABLE migraciones ENABLE ROW LEVEL SECURITY')

    const aplicadas = new Set((await cliente.query('SELECT nombre FROM migraciones')).rows.map((r) => r.nombre))
    const archivos = fs.readdirSync(CARPETA).filter((f) => f.endsWith('.sql')).sort()
    const pendientes = archivos.filter((f) => !aplicadas.has(f))

    if (pendientes.length === 0) {
      log(`Sin migraciones pendientes en el esquema "${esquema}".`)
      return
    }

    for (const archivo of pendientes) {
      const sql = fs.readFileSync(path.join(CARPETA, archivo), 'utf8')
      await cliente.query('BEGIN')
      try {
        await cliente.query(sql)
        await cliente.query('INSERT INTO migraciones (nombre) VALUES ($1)', [archivo])
        await cliente.query('COMMIT')
        log(`✔ ${archivo}`)
      } catch (error) {
        await cliente.query('ROLLBACK')
        throw new Error(`Falló la migración ${archivo}: ${error.message}`)
      }
    }
    log(`Listo: ${pendientes.length} migración(es) aplicada(s) en el esquema "${esquema}".`)
  } finally {
    await cliente.end()
  }
}

if (require.main === module) {
  migrar({ reset: process.argv.includes('--reset') }).catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = { migrar }
