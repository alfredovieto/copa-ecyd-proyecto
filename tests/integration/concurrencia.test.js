/**
 * Regresión: aprobar al mismo tiempo los 4 documentos de un jugador debe dejarlo aprobado.
 * (Sin bloquear al jugador, cada transacción recalculaba su estado sin ver las demás.)
 */
const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const { limpiar, crearEdicion, crearCategoria, crearInscripcionCompleta, tokenDe } = require('../helpers/datos')

test('BR-PLAYER-05 revisiones simultáneas de los documentos de un jugador lo dejan aprobado', async () => {
  await limpiar()
  const token = await tokenDe(app, 'registro')
  const edicion = await crearEdicion()
  const categoria = await crearCategoria(edicion.id)
  const insc = await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, estado: 'en_revision', jugadores: 1 })
  const docs = await db.consultar('SELECT id FROM documentos WHERE jugador_id = $1', [insc.jugadorIds[0]])

  const respuestas = await Promise.all(
    docs.map((d) =>
      request(app).patch(`/api/admin/documentos/${d.id}`).set('Authorization', `Bearer ${token}`).send({ estado: 'aprobado' }),
    ),
  )

  expect(respuestas.map((r) => r.status)).toEqual([200, 200, 200, 200])
  const jugador = await db.consultarUno('SELECT estado FROM jugadores WHERE id = $1', [insc.jugadorIds[0]])
  expect(jugador.estado).toBe('aprobado')
})
