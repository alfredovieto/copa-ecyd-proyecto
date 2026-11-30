import { API, PRODUCCION, SITIO } from './entorno.js'
import { limpiarDatosE2E } from './limpieza.js'

// Antes de empezar: borra restos de una corrida anterior y despierta la API (Render se duerme)
export default async function preparar() {
  console.log(`[E2E] Destino: ${SITIO} → ${API}${PRODUCCION ? ' (producción)' : ''}`)
  limpiarDatosE2E('inicial')

  const limite = Date.now() + 120_000
  for (;;) {
    try {
      const res = await fetch(`${API}/health`)
      if (res.ok) return console.log('[E2E] API lista.')
    } catch {
      // sigue intentando hasta el límite
    }
    if (Date.now() > limite) throw new Error(`La API no respondió en 2 minutos: ${API}/health`)
    await new Promise((r) => setTimeout(r, 3000))
  }
}
