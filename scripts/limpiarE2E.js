/**
 * Borra los datos que dejan las pruebas E2E: equipos cuyo nombre empieza con "E2E ",
 * con su inscripción, jugadores, pago, documentos (filas y archivos del bucket) y el
 * responsable/DT si no pertenece a otro equipo. No toca el seed ni la bitácora de
 * auditoría (es de solo inserción por diseño).
 *
 *   npm run e2e:limpiar
 */
const db = require('../src/config/db')
const storage = require('../src/config/storage')

const PREFIJO = 'E2E '

const limpiarDatosE2E = async ({ prefijo = PREFIJO } = {}) => {
  if (!prefijo.startsWith('E2E')) throw new Error('Por seguridad, el prefijo debe empezar con "E2E"')
  const patron = `${prefijo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

  const resultado = await db.transaccion(async (c) => {
    const equipos = (await db.consultar('SELECT id FROM equipos WHERE nombre LIKE $1', [patron], c)).map((e) => e.id)
    if (equipos.length === 0) return { equipos: 0, adultos: 0, rutas: [] }

    // Responsables/DT que no pertenecen a ningún otro equipo (si no, se conservan con sus documentos)
    const adultos = (
      await db.consultar(
        `SELECT DISTINCT m.adulto_id FROM miembros_equipo m
          WHERE m.equipo_id = ANY($1::uuid[])
            AND NOT EXISTS (
              SELECT 1 FROM miembros_equipo otro
               WHERE otro.adulto_id = m.adulto_id AND NOT (otro.equipo_id = ANY($1::uuid[]))
            )`,
        [equipos],
        c,
      )
    ).map((a) => a.adultoId)

    const rutas = (
      await db.consultar(
        `SELECT d.ruta_storage FROM documentos d
          LEFT JOIN jugadores j ON j.id = d.jugador_id
          WHERE j.equipo_id = ANY($1::uuid[]) OR d.adulto_id = ANY($2::uuid[])`,
        [equipos, adultos],
        c,
      )
    ).map((d) => d.rutaStorage)

    // Inscripción, jugadores (y sus documentos), pago y miembros se borran en cascada con el equipo
    await db.consultar('DELETE FROM equipos WHERE id = ANY($1::uuid[])', [equipos], c)
    await db.consultar('DELETE FROM documentos WHERE adulto_id = ANY($1::uuid[])', [adultos], c)
    await db.consultar('DELETE FROM adultos WHERE id = ANY($1::uuid[])', [adultos], c)

    return { equipos: equipos.length, adultos: adultos.length, rutas }
  })

  // Los archivos se borran después del COMMIT: si esto falla, la base ya quedó limpia
  for (let i = 0; i < resultado.rutas.length; i += 100) {
    await storage.eliminar(resultado.rutas.slice(i, i + 100))
  }
  return { equipos: resultado.equipos, adultos: resultado.adultos, archivos: resultado.rutas.length }
}

if (require.main === module) {
  limpiarDatosE2E()
    .then((r) => console.log(`Limpieza E2E: ${r.equipos} equipo(s), ${r.adultos} adulto(s) y ${r.archivos} archivo(s) borrados.`))
    .catch((error) => {
      console.error('No se pudo limpiar los datos E2E:', error.message)
      process.exitCode = 1
    })
    .finally(() => db.cerrar())
}

module.exports = { limpiarDatosE2E }
