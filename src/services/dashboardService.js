const db = require('../config/db')
const AppError = require('../utils/AppError')
const { ESTADOS } = require('../utils/maquinaEstados')

const EN_REVISION = ['enviada', 'en_revision']

/**
 * Resumen operativo de una edición (criterio de éxito #4 de PROYECTO.md: saber en cualquier
 * momento cuántos equipos hay por categoría y en qué estado están).
 * Sin `anio` usa la edición más reciente.
 */
const obtenerResumen = async ({ anio } = {}) => {
  const edicion = await db.consultarUno(
    `SELECT id, nombre, anio, estado, inscripciones_cierran
       FROM ediciones
      WHERE ($1::int IS NULL OR anio = $1)
      ORDER BY anio DESC
      LIMIT 1`,
    [anio ?? null],
  )
  if (!edicion) throw new AppError(404, 'EDICION_NO_ENCONTRADA', 'No hay una edición registrada')

  const [estados, categorias, documentos, pagos, totales] = await Promise.all([
    db.consultar(
      `SELECT estado, count(*)::int AS total FROM inscripciones WHERE edicion_id = $1 GROUP BY estado`,
      [edicion.id],
    ),
    db.consultar(
      `SELECT c.codigo, c.nombre,
              count(i.id)::int                                                     AS inscripciones,
              count(i.id) FILTER (WHERE i.estado = 'aprobada')::int                AS aprobadas,
              count(i.id) FILTER (WHERE i.estado = ANY($2::estado_inscripcion[]))::int AS en_revision,
              count(i.id) FILTER (WHERE i.estado = 'borrador')::int                AS borradores,
              COALESCE(sum((SELECT count(*) FROM jugadores j WHERE j.equipo_id = i.equipo_id)), 0)::int AS jugadores
         FROM categorias c
         LEFT JOIN equipos eq      ON eq.categoria_id = c.id
         LEFT JOIN inscripciones i ON i.equipo_id = eq.id
        WHERE c.edicion_id = $1
        GROUP BY c.id
        ORDER BY c.anio_nacimiento_desde DESC, c.nombre`,
      [edicion.id, EN_REVISION],
    ),
    db.consultarUno(
      `SELECT count(*)::int AS pendientes
         FROM documentos d
         LEFT JOIN jugadores j        ON j.id = d.jugador_id
         LEFT JOIN miembros_equipo m  ON m.adulto_id = d.adulto_id AND m.rol = 'dt'
         JOIN inscripciones i         ON i.equipo_id = COALESCE(j.equipo_id, m.equipo_id)
        WHERE d.edicion_id = $1 AND d.sustituido_en IS NULL AND d.estado = 'pendiente'
          AND i.estado = ANY($2::estado_inscripcion[])`,
      [edicion.id, EN_REVISION],
    ),
    db.consultarUno(
      `SELECT count(*) FILTER (WHERE estado = 'pendiente')::int AS pendientes,
              count(*) FILTER (WHERE estado = 'pagado')::int    AS pagados,
              count(*) FILTER (WHERE estado = 'cortesia')::int  AS cortesias,
              COALESCE(sum(monto_centavos) FILTER (WHERE estado = 'pagado'), 0)::int AS recaudado_centavos
         FROM pagos WHERE edicion_id = $1`,
      [edicion.id],
    ),
    db.consultarUno(
      `SELECT (SELECT count(*) FROM inscripciones WHERE edicion_id = $1)::int AS inscripciones,
              (SELECT count(*) FROM jugadores     WHERE edicion_id = $1)::int AS jugadores`,
      [edicion.id],
    ),
  ])

  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0]))
  for (const { estado, total } of estados) porEstado[estado] = total

  const msParaCierre = new Date(edicion.inscripcionesCierran) - Date.now()

  return {
    edicion: {
      id: edicion.id,
      nombre: edicion.nombre,
      anio: edicion.anio,
      estado: edicion.estado,
      inscripcionesCierran: edicion.inscripcionesCierran,
      diasParaCierre: msParaCierre > 0 ? Math.ceil(msParaCierre / 86_400_000) : 0,
    },
    totales,
    porEstado,
    porCategoria: categorias,
    pendientesDeRevision: porEstado.enviada + porEstado.en_revision,
    documentosPorRevisar: documentos.pendientes,
    pagos,
  }
}

module.exports = { obtenerResumen }
