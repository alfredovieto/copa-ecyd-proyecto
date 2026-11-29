/**
 * Comprueba la conexión con Supabase Storage: sube un PDF mínimo, genera una URL firmada
 * y lo borra. No deja nada en el bucket.
 *
 *   npm run storage:probar
 */
const storage = require('../src/config/storage')
const env = require('../src/config/env')

const main = async () => {
  const ruta = `prueba/conexion-${Date.now()}.pdf`
  const pdf = Buffer.from('%PDF-1.4\n% prueba de conexion\n')

  await storage.subir(ruta, pdf, 'application/pdf')
  console.log(`✔ Subida al bucket "${env.SUPABASE_BUCKET}"`)

  const url = await storage.urlFirmada(ruta, 60)
  console.log(`✔ URL firmada generada (${url.slice(0, 60)}…)`)

  await storage.eliminar([ruta])
  console.log('✔ Archivo de prueba eliminado. Storage funciona.')
}

main().catch((error) => {
  console.error(`✘ ${error.codigo ?? ''} ${error.message}`)
  process.exitCode = 1
})
