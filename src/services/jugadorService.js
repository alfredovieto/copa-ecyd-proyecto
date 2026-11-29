const db = require('../config/db')
const AppError = require('../utils/AppError')
const { verificarElegibilidad } = require('../utils/elegibilidad')
const { verificarInscripcionesAbiertas } = require('./edicionService')
const { registrarEvento } = require('./auditoria')
const storage = require('../config/storage')

const ESTADOS_EDITABLES = ['borrador', 'cambios_solicitados']

const COLUMNAS = `id, nombres, apellidos, fecha_nacimiento, curp, nombre_tutor, telefono_tutor, numero_camiseta, estado`

/**
 * Bloquea la inscripción (FOR UPDATE) y verifica que se pueda editar:
 *  - BR-ACC-07: solo en `borrador` o `cambios_solicitados`.
 *  - BR-CLOSE-01: dentro del periodo de inscripción.
 * Devuelve la inscripción con su categoría y edición.
 */
const contextoEditable = async (cliente, inscripcionId) => {
  const ctx = await db.consultarUno(
    `SELECT i.id, i.estado, i.equipo_id, i.edicion_id,
            e.estado AS edicion_estado, e.inscripciones_abren, e.inscripciones_cierran,
            c.nombre AS categoria_nombre, c.anio_nacimiento_desde, c.anio_nacimiento_hasta, c.max_jugadores
       FROM inscripciones i
       JOIN ediciones e  ON e.id = i.edicion_id
       JOIN equipos eq   ON eq.id = i.equipo_id
       JOIN categorias c ON c.id = eq.categoria_id
      WHERE i.id = $1
        FOR UPDATE OF i`,
    [inscripcionId],
    cliente,
  )

  if (!ESTADOS_EDITABLES.includes(ctx.estado)) {
    throw new AppError(409, 'INSCRIPCION_NO_EDITABLE', `Una inscripción en estado "${ctx.estado}" ya no se puede editar`)
  }
  verificarInscripcionesAbiertas({
    estado: ctx.edicionEstado,
    inscripcionesAbren: ctx.inscripcionesAbren,
    inscripcionesCierran: ctx.inscripcionesCierran,
  })

  return {
    ...ctx,
    categoria: {
      nombre: ctx.categoriaNombre,
      anioNacimientoDesde: ctx.anioNacimientoDesde,
      anioNacimientoHasta: ctx.anioNacimientoHasta,
      maxJugadores: ctx.maxJugadores,
    },
  }
}

const buscarJugadorDelEquipo = async (cliente, equipoId, jugadorId) => {
  const jugador = await db.consultarUno(`SELECT ${COLUMNAS} FROM jugadores WHERE id = $1 AND equipo_id = $2`, [jugadorId, equipoId], cliente)
  if (!jugador) throw new AppError(404, 'JUGADOR_NO_ENCONTRADO', 'El jugador no pertenece a esta inscripción')
  return jugador
}

const agregarJugador = (inscripcionId, datos) =>
  db.transaccion(async (c) => {
    const ctx = await contextoEditable(c, inscripcionId)
    verificarElegibilidad(datos, ctx.categoria)

    const { total } = await db.consultarUno('SELECT count(*)::int AS total FROM jugadores WHERE equipo_id = $1', [ctx.equipoId], c)
    if (total >= ctx.categoria.maxJugadores) {
      throw new AppError(422, 'MAXIMO_JUGADORES', `La categoría admite máximo ${ctx.categoria.maxJugadores} jugadores`)
    }

    const jugador = await db.consultarUno(
      `INSERT INTO jugadores (equipo_id, edicion_id, nombres, apellidos, fecha_nacimiento, curp,
                              nombre_tutor, telefono_tutor, numero_camiseta)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING ${COLUMNAS}`,
      [
        ctx.equipoId, ctx.edicionId, datos.nombres, datos.apellidos, datos.fechaNacimiento, datos.curp,
        datos.nombreTutor, datos.telefonoTutor, datos.numeroCamiseta ?? null,
      ],
      c,
    )

    await registrarEvento(c, {
      edicionId: ctx.edicionId, actorTipo: 'responsable', accion: 'agregar_jugador', entidad: 'jugador',
      entidadId: jugador.id, estadoNuevo: jugador.estado, metadata: { inscripcionId },
    })
    return jugador
  })

const editarJugador = (inscripcionId, jugadorId, datos) =>
  db.transaccion(async (c) => {
    const ctx = await contextoEditable(c, inscripcionId)
    const anterior = await buscarJugadorDelEquipo(c, ctx.equipoId, jugadorId)
    verificarElegibilidad(datos, ctx.categoria)

    // Al corregir los datos, el jugador vuelve a quedar pendiente de revisión
    const jugador = await db.consultarUno(
      `UPDATE jugadores
          SET nombres = $3, apellidos = $4, fecha_nacimiento = $5, curp = $6, nombre_tutor = $7,
              telefono_tutor = $8, numero_camiseta = $9, estado = 'pendiente'
        WHERE id = $1 AND equipo_id = $2
        RETURNING ${COLUMNAS}`,
      [
        jugadorId, ctx.equipoId, datos.nombres, datos.apellidos, datos.fechaNacimiento, datos.curp,
        datos.nombreTutor, datos.telefonoTutor, datos.numeroCamiseta ?? null,
      ],
      c,
    )

    await registrarEvento(c, {
      edicionId: ctx.edicionId, actorTipo: 'responsable', accion: 'editar_jugador', entidad: 'jugador',
      entidadId: jugadorId, estadoPrevio: anterior.estado, estadoNuevo: jugador.estado, metadata: { inscripcionId },
    })
    return jugador
  })

const eliminarJugador = async (inscripcionId, jugadorId) => {
  const rutas = await db.transaccion(async (c) => {
    const ctx = await contextoEditable(c, inscripcionId)
    const anterior = await buscarJugadorDelEquipo(c, ctx.equipoId, jugadorId)
    const documentos = await db.consultar('SELECT ruta_storage FROM documentos WHERE jugador_id = $1', [jugadorId], c)

    await db.consultar('DELETE FROM jugadores WHERE id = $1', [jugadorId], c)

    await registrarEvento(c, {
      edicionId: ctx.edicionId, actorTipo: 'responsable', accion: 'eliminar_jugador', entidad: 'jugador',
      entidadId: jugadorId, estadoPrevio: anterior.estado, metadata: { inscripcionId },
    })
    return documentos.map((d) => d.rutaStorage)
  })

  // Después del commit: los archivos del jugador ya no se necesitan (datos de un menor)
  await storage.eliminar(rutas).catch((error) => console.error('No se pudieron borrar archivos:', error.message))
}

module.exports = { agregarJugador, editarJugador, eliminarJugador, contextoEditable, buscarJugadorDelEquipo }
