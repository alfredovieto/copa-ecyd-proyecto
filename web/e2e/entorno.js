// Destino de las pruebas E2E. `npm run e2e:prod` apunta al sitio publicado; `npm run e2e`, al local.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
export const RAIZ_REPO = path.resolve(aqui, '../..')

// El .env de la raíz trae la contraseña de los usuarios demo (SEED_ADMIN_PASSWORD) y la conexión
// que usa la limpieza. Se lee aquí, en tu computadora: nunca se escribe en el código ni en los reportes.
try {
  process.loadEnvFile(path.join(RAIZ_REPO, '.env'))
} catch {
  // Sin .env: se corren solo las pruebas que no necesitan el panel ni la limpieza
}

export const PRODUCCION = process.env.npm_lifecycle_event === 'e2e:prod' || process.env.E2E_DESTINO === 'produccion'

export const SITIO = PRODUCCION
  ? 'https://copa-ecyd-proyecto.vercel.app'
  : (process.env.E2E_BASE_URL ?? 'http://localhost:4173')

export const API = PRODUCCION ? 'https://copa-ecyd-api.onrender.com/api' : (process.env.E2E_API_URL ?? 'http://localhost:5000/api')

// Capturas: las de producción son evidencia del proyecto; las locales no se versionan
export const CARPETA_CAPTURAS = PRODUCCION
  ? path.join(RAIZ_REPO, 'docs/evidencias/e2e-produccion')
  : path.join(aqui, '../e2e-resultados/capturas')

export const PANEL = {
  registro: 'registro@demo.local',
  coordinacion: 'coordinacion@demo.local',
  password: process.env.E2E_PANEL_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD,
}

// Prefijo de los equipos que crean las pruebas: la limpieza borra solo los que empiezan así
export const PREFIJO_EQUIPO = 'E2E '
