const db = require('../config/db')
const AppError = require('../utils/AppError')
const { generarCodigoAcceso, hashCodigoAcceso } = require('../utils/codigoAcceso')
const { verificarInscripcionesAbiertas } = require('./edicionService')
const { evaluarCompletitud } = require('./completitud')
const { registrarEvento } = require('./auditoria')
const { contextoEditable } = require('./jugadorService')

/**
 * BR-TEAM-06: un mismo adulto (por correo, dentro de la edición) puede ser responsable o DT
 * de varios equipos. Si ya existe se reutiliza; sus datos no se sobrescriben.
 */
const obtenerOCrearAdulto = async (cliente, edicionId, { nombreCompleto, email, telefono }) => {
  const fila = await db.consultarUno(
    `INSERT INTO adultos (edicion_id, nombre_completo, email, telefono)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT ON CONSTRAINT adultos_email_uq DO UPDATE SET email = adultos.email
     RETURNING id`,
    [edicionId, nombreCompleto, email, telefono],
    cliente,
  )
  return fila.id
}

/**
 * Crea equipo + responsable + DT + inscripción en `borrador`, todo en una transacción.
 * Devuelve el detalle y el código de acceso en claro (única vez que se muestra).
 */
const crearInscripcion = async ({ equipo, responsable, dt }) => {
  const codigoAcceso = generarCodigoAcceso()

  const inscripcionId = await db.transaccion(async (c) => {
    const categoria = await db.consultarUno(
      `SELECT c.id, c.activa, e.id AS edicion_id, e.estado, e.inscripciones_abren, e.inscripciones_cierran
         FROM categorias c
         JOIN ediciones e ON e.id = c.edicion_id
        WHERE c.id = $1`,
      [equipo.categoriaId],
      c,
    )
    if (!categoria || !categoria.activa) {
      throw new AppError(422, 'CATEGORIA_INVALIDA', 'La categoría no existe o no está disponible')
    }
    verificarInscripcionesAbiertas(categoria)

    const nuevoEquipo = await db.consultarUno(
      `INSERT INTO equipos (edicion_id, categoria_id, nombre, institucion, ciudad)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [categoria.edicionId, categoria.id, equipo.nombre, equipo.institucion, equipo.ciudad],
      c,
    )

    const responsableId = await obtenerOCrearAdulto(c, categoria.edicionId, responsable)
    const dtId = dt ? await obtenerOCrearAdulto(c, categoria.edicionId, dt) : responsableId

    await db.consultar(
      `INSERT INTO miembros_equipo (equipo_id, adulto_id, rol) VALUES ($1, $2, 'responsable'), ($1, $3, 'dt')`,
      [nuevoEquipo.id, responsableId, dtId],
      c,
    )

    const inscripcion = await db.consultarUno(
      `INSERT INTO inscripciones (edicion_id, equipo_id, codigo_acceso_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      [categoria.edicionId, nuevoEquipo.id, hashCodigoAcceso(codigoAcceso)],
      c,
    )

    await registrarEvento(c, {
      edicionId: categoria.edicionId,
      actorTipo: 'responsable',
      accion: 'crear_inscripcion',
      entidad: 'inscripcion',
      entidadId: inscripcion.id,
      estadoNuevo: 'borrador',
    })

    return inscripcion.id
  })

  return { inscripcion: await obtenerDetalle(inscripcionId), codigoAcceso }
}

/**
 * Detalle completo de una inscripción, con la lista de lo que le falta para enviarse.
 */
const obtenerDetalle = async (inscripcionId) => {
  const base = await db.consultarUno(
    `SELECT i.id, i.estado, i.acepta_reglamento_en, i.version_reglamento, i.enviada_en, i.decidida_en,
            i.motivo_decision, i.creado_en, i.actualizado_en,
            e.id AS edicion_id, e.nombre AS edicion_nombre, e.inscripciones_cierran,
            eq.id AS equipo_id, eq.nombre AS equipo_nombre, eq.institucion, eq.ciudad,
            c.id AS categoria_id, c.nombre AS categoria_nombre, c.codigo AS categoria_codigo,
            c.anio_nacimiento_desde, c.anio_nacimiento_hasta, c.min_jugadores, c.max_jugadores,
            c.precio_centavos, c.moneda
       FROM inscripciones i
       JOIN ediciones e   ON e.id = i.edicion_id
       JOIN equipos eq    ON eq.id = i.equipo_id
       JOIN categorias c  ON c.id = eq.categoria_id
      WHERE i.id = $1`,
    [inscripcionId],
  )
  if (!base) throw new AppError(404, 'INSCRIPCION_NO_ENCONTRADA', 'La inscripción no existe')

  const [miembros, jugadores, pago] = await Promise.all([
    db.consultar(
      `SELECT m.rol, a.id, a.nombre_completo, a.email, a.telefono
         FROM miembros_equipo m JOIN adultos a ON a.id = m.adulto_id
        WHERE m.equipo_id = $1`,
      [base.equipoId],
    ),
    db.consultar(
      `SELECT id, nombres, apellidos, fecha_nacimiento, curp, nombre_tutor, telefono_tutor, numero_camiseta, estado
         FROM jugadores WHERE equipo_id = $1 ORDER BY apellidos, nombres`,
      [base.equipoId],
    ),
    db.consultarUno(
      `SELECT id, monto_centavos, moneda, estado, pagado_en FROM pagos WHERE inscripcion_id = $1`,
      [inscripcionId],
    ),
  ])

  const responsable = miembros.find((m) => m.rol === 'responsable')
  const dt = miembros.find((m) => m.rol === 'dt')

  const documentos = jugadores.length
    ? await db.consultar(
        `SELECT id, jugador_id, tipo, estado, motivo_rechazo, comentario_rechazo, subido_en
           FROM documentos
          WHERE jugador_id = ANY($1::uuid[]) AND sustituido_en IS NULL`,
        [jugadores.map((j) => j.id)],
      )
    : []
  const documentoDt = dt
    ? await db.consultarUno(
        `SELECT id, tipo, estado, motivo_rechazo, comentario_rechazo, subido_en
           FROM documentos
          WHERE adulto_id = $1 AND tipo = 'identificacion_oficial' AND sustituido_en IS NULL`,
        [dt.id],
      )
    : null

  const sinRol = ({ rol, ...resto }) => resto
  const categoria = {
    id: base.categoriaId,
    nombre: base.categoriaNombre,
    codigo: base.categoriaCodigo,
    anioNacimientoDesde: base.anioNacimientoDesde,
    anioNacimientoHasta: base.anioNacimientoHasta,
    minJugadores: base.minJugadores,
    maxJugadores: base.maxJugadores,
    precioCentavos: base.precioCentavos,
    moneda: base.moneda,
  }
  const jugadoresConDocs = jugadores.map((j) => ({
    ...j,
    documentos: documentos.filter((d) => d.jugadorId === j.id).map(({ jugadorId, ...d }) => d),
  }))

  return {
    id: base.id,
    estado: base.estado,
    edicion: { id: base.edicionId, nombre: base.edicionNombre, inscripcionesCierran: base.inscripcionesCierran },
    categoria,
    equipo: { id: base.equipoId, nombre: base.equipoNombre, institucion: base.institucion, ciudad: base.ciudad },
    responsable: responsable ? sinRol(responsable) : null,
    dt: dt ? { ...sinRol(dt), esResponsable: dt.id === responsable?.id, identificacion: documentoDt } : null,
    jugadores: jugadoresConDocs,
    pago,
    aceptaReglamentoEn: base.aceptaReglamentoEn,
    versionReglamento: base.versionReglamento,
    enviadaEn: base.enviadaEn,
    decididaEn: base.decididaEn,
    motivoDecision: base.motivoDecision,
    creadoEn: base.creadoEn,
    actualizadoEn: base.actualizadoEn,
    pendientes: evaluarCompletitud({
      categoria,
      jugadores: jugadoresConDocs,
      documentoDt,
      aceptaReglamento: Boolean(base.aceptaReglamentoEn),
    }),
  }
}

/**
 * Lee, dentro de la transacción, lo necesario para evaluar la completitud (PROYECTO.md §5.1).
 */
const cargarCompletitud = async (c, equipoId) => {
  const categoria = await db.consultarUno(
    `SELECT c.min_jugadores, c.max_jugadores, c.precio_centavos, c.moneda
       FROM equipos eq JOIN categorias c ON c.id = eq.categoria_id
      WHERE eq.id = $1`,
    [equipoId],
    c,
  )
  const jugadores = await db.consultar(
    `SELECT j.id, j.nombres, j.apellidos,
            COALESCE(json_agg(json_build_object('tipo', d.tipo)) FILTER (WHERE d.id IS NOT NULL), '[]') AS documentos
       FROM jugadores j
       LEFT JOIN documentos d ON d.jugador_id = j.id AND d.sustituido_en IS NULL
      WHERE j.equipo_id = $1
      GROUP BY j.id`,
    [equipoId],
    c,
  )
  const documentoDt = await db.consultarUno(
    `SELECT d.id
       FROM miembros_equipo m
       JOIN documentos d ON d.adulto_id = m.adulto_id AND d.tipo = 'identificacion_oficial' AND d.sustituido_en IS NULL
      WHERE m.equipo_id = $1 AND m.rol = 'dt'`,
    [equipoId],
    c,
  )
  return { categoria, jugadores, documentoDt }
}

/**
 * borrador / cambios_solicitados → enviada (PROYECTO.md §5.1).
 * El responsable acepta el reglamento en este paso. Si falta algo → 422 con la lista de pendientes.
 * Al primer envío se crea el pago con el precio de la categoría (BR-PAY-08).
 */
const enviarInscripcion = async (inscripcionId, { versionReglamento }) => {
  await db.transaccion(async (c) => {
    const ctx = await contextoEditable(c, inscripcionId)
    const { categoria, jugadores, documentoDt } = await cargarCompletitud(c, ctx.equipoId)

    const pendientes = evaluarCompletitud({ categoria, jugadores, documentoDt, aceptaReglamento: true })
    if (pendientes.length > 0) {
      throw new AppError(422, 'INSCRIPCION_INCOMPLETA', 'A la inscripción todavía le faltan datos', pendientes)
    }

    await db.consultar(
      `UPDATE inscripciones
          SET estado = 'enviada', enviada_en = now(), acepta_reglamento_en = now(), version_reglamento = $2
        WHERE id = $1`,
      [inscripcionId, versionReglamento],
      c,
    )

    await db.consultar(
      `INSERT INTO pagos (inscripcion_id, edicion_id, monto_centavos, moneda)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (inscripcion_id) DO NOTHING`,
      [inscripcionId, ctx.edicionId, categoria.precioCentavos, categoria.moneda],
      c,
    )

    await registrarEvento(c, {
      edicionId: ctx.edicionId,
      actorTipo: 'responsable',
      accion: 'enviar_inscripcion',
      entidad: 'inscripcion',
      entidadId: inscripcionId,
      estadoPrevio: ctx.estado,
      estadoNuevo: 'enviada',
      metadata: { versionReglamento },
    })
  })

  return obtenerDetalle(inscripcionId)
}

/**
 * BR-ACC-02/05: el responsable entra solo con su código. Se busca por el hash (nunca se guarda
 * el código en claro) y se devuelve únicamente el id y el estado de SU inscripción.
 */
const buscarPorCodigo = async (codigo) => {
  const inscripcion = await db.consultarUno('SELECT id, estado FROM inscripciones WHERE codigo_acceso_hash = $1', [
    hashCodigoAcceso(codigo),
  ])
  if (!inscripcion) throw new AppError(403, 'CODIGO_INVALIDO', 'El código de acceso no es válido')
  return inscripcion
}

module.exports = { crearInscripcion, obtenerDetalle, enviarInscripcion, buscarPorCodigo }
