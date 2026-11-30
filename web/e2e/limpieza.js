// Corre `npm run e2e:limpiar` en la raíz: borra los equipos "E2E …" y sus archivos.
import { execFileSync } from 'node:child_process'
import { PRODUCCION, RAIZ_REPO } from './entorno.js'

export function limpiarDatosE2E(momento) {
  if (process.env.E2E_SIN_LIMPIEZA) return console.log(`[E2E] Limpieza ${momento} omitida (E2E_SIN_LIMPIEZA).`)
  if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_TEST) {
    return console.warn(`[E2E] Limpieza ${momento} omitida: no hay conexión a la base en el .env de la raíz.`)
  }
  // Contra producción se limpia la base real y el bucket de Supabase (modo development de la API)
  const env = PRODUCCION ? { ...process.env, NODE_ENV: 'development' } : process.env
  const salida = execFileSync(process.execPath, ['scripts/limpiarE2E.js'], { cwd: RAIZ_REPO, env, encoding: 'utf8' })
  console.log(`[E2E] ${momento}: ${salida.trim()}`)
}
