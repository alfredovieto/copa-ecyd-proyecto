/**
 * Corre la colección del demo con Newman (el runner de línea de comandos de Postman):
 * los mismos requests y verificaciones que el Runner de la app.
 *
 *   npm run postman:local    → contra la API local (http://localhost:5000/api)
 *   npm run postman:render   → contra la API publicada en Render
 *
 * La contraseña de los usuarios demo se toma de SEED_ADMIN_PASSWORD del .env: no se escribe
 * en la colección, en los entornos ni en la salida.
 */
const path = require('node:path')
const raiz = path.resolve(__dirname, '..')
require('dotenv').config({ path: path.join(raiz, '.env'), quiet: true })
const newman = require('newman')

const destino = process.argv[2] === 'render' ? 'render' : 'local'
const password = process.env.SEED_ADMIN_PASSWORD
if (!password) {
  console.error('Falta SEED_ADMIN_PASSWORD en el .env')
  process.exit(1)
}

console.log(`Corriendo la colección contra ${destino}…`)
newman.run(
  {
    collection: path.join(raiz, 'postman/copa-ecyd.postman_collection.json'),
    environment: path.join(raiz, `postman/${destino}.postman_environment.json`),
    envVar: [{ key: 'passwordDemo', value: password }],
    workingDir: raiz,
    reporters: ['cli'],
    timeoutRequest: 90_000, // Render (plan gratuito) tarda en despertar
  },
  (error, resumen) => {
    if (error) {
      console.error('No se pudo correr la colección:', error.message)
      process.exitCode = 1
      return
    }
    const fallas = resumen.run.failures.length
    console.log(fallas === 0 ? '✔ Todas las verificaciones pasaron.' : `✘ ${fallas} verificación(es) fallaron.`)
    if (destino === 'render') console.log('Para borrar el equipo de prueba que creó la corrida: npm run e2e:limpiar')
    process.exitCode = fallas > 0 ? 1 : 0
  },
)
