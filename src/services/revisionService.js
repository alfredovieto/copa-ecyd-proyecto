const db = require('../config/db')
const AppError = require('../utils/AppError')
const { verificarTransicionPanel, accionesDisponibles } = require('../utils/maquinaEstados')
const { obtenerDetalle } = require('./inscripcionService')
const { registrarEvento } = require('./auditoria')

const DOCUMENTOS_JUGADOR = 4

/** Listado para el panel, con filtros opcionales por estado y por categoría (código). */
const listarInscripciones = ({ estado, categoria } = {}) =>
  db.consultar(
    `SELECT i.id, i.estado, i.enviada_en, i.actualizado_en,
            eq.nombre AS equipo, eq.institucion, eq.ciudad,
            c.nombre AS categoria, c.codigo AS categoria_codigo,
            (SELECT count(*)::int FROM jugadores j WHERE j.equipo_id = eq.id) AS jugadores,
            p.estado AS pago
       FROM inscripciones i
       JOIN equipos eq   ON eq.id = i.equipo_id
       JOIN categorias c ON c.id = eq.categoria_id
       LEFT JOIN pagos p ON p.inscripcion_id = i.id
      WHERE ($1::estado_inscripcion IS NULL OR i.estado = $1)
        AND ($2::text IS NULL OR c.codigo = $2)
      ORDER BY i.enviada_en NULLS LAST, eq.nombre`,
    [estado ?? null, categoria ?? null],
  )

/** Detalle para el panel: lo mismo que ve el responsable, más historial y acciones posibles. */
const detalleParaPanel = async (inscripcionId, usuario) => {
  const detalle = await obtenerDetalle(inscripcionId)
  const historial = await db.consultar(
    `SELECT e.accion, e.entidad, e.estado_previo, e.estado_nuevo, e.motivo, e.actor_tipo,
            u.nombre AS actor_nombre, e.creado_en
       FROM eventos_auditoria e
       LEFT JOIN usuarios u ON u.id = e.actor_usuario_id
      WHERE (e.entidad = 'inscripcion' AND e.entidad_id = $1) OR e.metadata->>'inscripcionId' = $1::text
      ORDER BY e.creado_en`,
    [inscripcionId],
  )
  return { ...detalle, historial, accionesDisponibles: accionesDisponibles(detalle.estado, usuario.rol) }
}

/**
 * PROYECTO.md §5.2: para aprobar, todos los jugadores aprobados, identificación del DT
 * aprobada y pago pagado o cortesía. Devuelve la lista de lo que falta.
 */
const faltantesParaAprobar = async (c, equipoId, inscripcionId) => {
  const faltantes = []

  const { total, aprobados } = await db.consultarUno(
    `SELECT count(*)::int AS total, count(*) FILTER (WHERE estado = 'aprobado')::int AS aprobados
       FROM jugadores WHERE equipo_id = $1`,
    [equipoId],
    c,
  )
  if (total === 0 || aprobados < total) {
    faltantes.push({ codigo: 'JUGADORES_SIN_APROBAR', mensaje: `Jugadores aprobados: ${aprobados} de ${total}` })
  }

  const dt = await db.consultarUno(
    `SELECT d.estado
       FROM miembros_equipo m
       LEFT JOIN documentos d ON d.adulto_id = m.adulto_id AND d.tipo = 'identificacion_oficial' AND d.sustituido_en IS NULL
      WHERE m.equipo_id = $1 AND m.rol = 'dt'`,
    [equipoId],
    c,
  )
  if (dt?.estado !== 'aprobado') {
    faltantes.push({ codigo: 'IDENTIFICACION_DT_SIN_APROBAR', mensaje: 'La identificación del DT no está aprobada' })
  }

  const pago = await db.consultarUno('SELECT estado FROM pagos WHERE inscripcion_id = $1', [inscripcionId], c)
  if (!['pagado', 'cortesia'].includes(pago?.estado)) {
    faltantes.push({ codigo: 'PAGO_PENDIENTE', mensaje: 'El pago no está registrado' })
  }

  return faltantes
}

/**
 * Cambia el estado de una inscripción desde el panel, validando la máquina de estados,
 * el rol y las condiciones de aprobación. El cambio y su auditoría van en la misma transacción.
 */
const cambiarEstado = async (inscripcionId, { a, motivo }, usuario) => {
  await db.transaccion(async (c) => {
    const insc = await db.consultarUno(
      'SELECT id, estado, equipo_id, edicion_id FROM inscripciones WHERE id = $1 FOR UPDATE',
      [inscripcionId],
      c,
    )
    if (!insc) throw new AppError(404, 'INSCRIPCION_NO_ENCONTRADA', 'La inscripción no existe')

    verificarTransicionPanel({ de: insc.estado, a, rol: usuario.rol, motivo })

    if (a === 'aprobada') {
      const faltantes = await faltantesParaAprobar(c, insc.equipoId, inscripcionId)
      if (faltantes.length > 0) {
        throw new AppError(422, 'NO_APROBABLE', 'La inscripción todavía no cumple las condiciones para aprobarse', faltantes)
      }
    }

    const esDecision = ['aprobada', 'rechazada', 'cancelada'].includes(a)
    await db.consultar(
      `UPDATE inscripciones
          SET estado = $2,
              decidida_en     = CASE WHEN $3 THEN now() ELSE decidida_en END,
              decidida_por_id = CASE WHEN $3 THEN $4::uuid ELSE decidida_por_id END,
              motivo_decision = COALESCE($5, motivo_decision)
        WHERE id = $1`,
      [inscripcionId, a, esDecision, usuario.id, motivo?.trim() || null],
      c,
    )

    await registrarEvento(c, {
      edicionId: insc.edicionId,
      actorTipo: 'usuario',
      actorUsuarioId: usuario.id,
      accion: 'cambiar_estado',
      entidad: 'inscripcion',
      entidadId: inscripcionId,
      estadoPrevio: insc.estado,
      estadoNuevo: a,
      motivo: motivo?.trim() || null,
    })
  })

  return detalleParaPanel(inscripcionId, usuario)
}

/**
 * Registro aprueba o rechaza un documento (BR-DOC-04). Después recalcula el estado del jugador
 * (BR-PLAYER-05): aprobado con sus 4 documentos aprobados; cambios_solicitados si alguno se rechazó.
 */
const revisarDocumento = (documentoId, { estado, motivoRechazo, comentarioRechazo }, usuario) =>
  db.transaccion(async (c) => {
    const doc = await db.consultarUno(
      `SELECT d.id, d.estado, d.jugador_id, d.adulto_id, d.sustituido_en, d.edicion_id
         FROM documentos d WHERE d.id = $1 FOR UPDATE`,
      [documentoId],
      c,
    )
    if (!doc) throw new AppError(404, 'DOCUMENTO_NO_ENCONTRADO', 'El documento no existe')

    // Bloquea al jugador: si se revisan varios de sus documentos al mismo tiempo, cada revisión
    // espera a la anterior y el recálculo de su estado ve todas las revisiones confirmadas.
    if (doc.jugadorId) {
      await db.consultar('SELECT id FROM jugadores WHERE id = $1 FOR UPDATE', [doc.jugadorId], c)
    }
    if (doc.sustituidoEn) {
      throw new AppError(409, 'DOCUMENTO_SUSTITUIDO', 'Este documento ya fue reemplazado por uno más reciente')
    }

    // La inscripción a la que pertenece debe estar en revisión.
    // (Un DT puede estarlo en varios equipos: se toma la inscripción que está en revisión.)
    const insc = doc.jugadorId
      ? await db.consultarUno(
          `SELECT i.id, i.estado FROM jugadores j JOIN inscripciones i ON i.equipo_id = j.equipo_id WHERE j.id = $1`,
          [doc.jugadorId],
          c,
        )
      : await db.consultarUno(
          `SELECT i.id, i.estado
             FROM miembros_equipo m JOIN inscripciones i ON i.equipo_id = m.equipo_id
            WHERE m.adulto_id = $1 AND m.rol = 'dt'
            ORDER BY (i.estado IN ('enviada', 'en_revision')) DESC
            LIMIT 1`,
          [doc.adultoId],
          c,
        )
    if (!insc || !['enviada', 'en_revision'].includes(insc.estado)) {
      throw new AppError(409, 'INSCRIPCION_NO_EN_REVISION', 'Solo se revisan documentos de inscripciones enviadas o en revisión')
    }

    if (estado === 'rechazado' && !motivoRechazo) {
      throw new AppError(400, 'MOTIVO_REQUERIDO', 'El rechazo exige un motivo')
    }
    if (motivoRechazo === 'otro' && !comentarioRechazo?.trim()) {
      throw new AppError(400, 'COMENTARIO_REQUERIDO', 'El motivo "otro" exige un comentario')
    }

    const revisado = await db.consultarUno(
      `UPDATE documentos
          SET estado = $2, motivo_rechazo = $3, comentario_rechazo = $4, revisado_por_id = $5, revisado_en = now()
        WHERE id = $1
        RETURNING id, tipo, estado, motivo_rechazo, comentario_rechazo, revisado_en`,
      [
        documentoId, estado, estado === 'rechazado' ? motivoRechazo : null,
        estado === 'rechazado' ? comentarioRechazo?.trim() || null : null, usuario.id,
      ],
      c,
    )

    let jugador = null
    if (doc.jugadorId) {
      jugador = await db.consultarUno(
        `UPDATE jugadores j
            SET estado = CASE
                  WHEN r.rechazados > 0 THEN 'cambios_solicitados'::estado_jugador
                  WHEN r.aprobados = $2 THEN 'aprobado'::estado_jugador
                  ELSE 'pendiente'::estado_jugador
                END
           FROM (SELECT count(*) FILTER (WHERE estado = 'aprobado')  AS aprobados,
                        count(*) FILTER (WHERE estado = 'rechazado') AS rechazados
                   FROM documentos WHERE jugador_id = $1 AND sustituido_en IS NULL) r
          WHERE j.id = $1
          RETURNING j.id, j.estado`,
        [doc.jugadorId, DOCUMENTOS_JUGADOR],
        c,
      )
    }

    await registrarEvento(c, {
      edicionId: doc.edicionId,
      actorTipo: 'usuario',
      actorUsuarioId: usuario.id,
      accion: 'revisar_documento',
      entidad: 'documento',
      entidadId: documentoId,
      estadoPrevio: doc.estado,
      estadoNuevo: estado,
      motivo: estado === 'rechazado' ? motivoRechazo : null,
      metadata: { inscripcionId: insc.id },
    })

    return { documento: revisado, jugador }
  })

module.exports = { listarInscripciones, detalleParaPanel, cambiarEstado, revisarDocumento, faltantesParaAprobar }
