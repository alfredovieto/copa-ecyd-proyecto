const db = require('../config/db')
const storage = require('../config/storage')
const AppError = require('../utils/AppError')
const { detectarTipo } = require('../utils/tipoArchivo')
const { contextoEditable, buscarJugadorDelEquipo } = require('./jugadorService')
const { registrarEvento } = require('./auditoria')

const SEGUNDOS_URL_FIRMADA = 5 * 60

const COLUMNAS_PUBLICAS = `id, tipo, estado, mime_type, tamano_bytes, motivo_rechazo, comentario_rechazo, subido_en`

const validarArchivo = (archivo, tipo) => {
  if (!archivo) throw new AppError(400, 'ARCHIVO_REQUERIDO', 'Adjunta el archivo en el campo "archivo"')

  const detectado = detectarTipo(archivo.buffer)
  if (!detectado) {
    throw new AppError(422, 'TIPO_ARCHIVO_INVALIDO', 'Solo se aceptan archivos PDF, JPG o PNG')
  }
  if (tipo === 'foto' && detectado.mimeType === 'application/pdf') {
    throw new AppError(422, 'FOTO_DEBE_SER_IMAGEN', 'La foto debe ser una imagen JPG o PNG')
  }
  return detectado
}

/**
 * Guarda un documento nuevo. Si ya había uno vigente del mismo tipo, lo marca como sustituido
 * (se conserva el historial, BR-DOC-03). El archivo se sube a Storage dentro de la transacción;
 * si la base falla después, el archivo recién subido se elimina para no dejar huérfanos.
 */
const guardarDocumento = async ({ inscripcionId, jugadorId, esDt, tipo, archivo }) => {
  const detectado = validarArchivo(archivo, tipo)
  let rutaSubida

  try {
    return await db.transaccion(async (c) => {
      const ctx = await contextoEditable(c, inscripcionId)

      let duenio
      if (esDt) {
        const dt = await db.consultarUno(
          `SELECT adulto_id FROM miembros_equipo WHERE equipo_id = $1 AND rol = 'dt'`,
          [ctx.equipoId],
          c,
        )
        duenio = { columna: 'adulto_id', id: dt.adultoId, carpeta: `adulto-${dt.adultoId}` }
      } else {
        await buscarJugadorDelEquipo(c, ctx.equipoId, jugadorId)
        duenio = { columna: 'jugador_id', id: jugadorId, carpeta: `jugador-${jugadorId}` }
      }

      const anterior = await db.consultarUno(
        `SELECT id FROM documentos WHERE ${duenio.columna} = $1 AND tipo = $2 AND sustituido_en IS NULL FOR UPDATE`,
        [duenio.id, tipo],
        c,
      )
      if (anterior) {
        await db.consultar('UPDATE documentos SET sustituido_en = now() WHERE id = $1', [anterior.id], c)
      }

      const ruta = `${ctx.edicionId}/${duenio.carpeta}/${tipo}-${Date.now()}.${detectado.extension}`
      await storage.subir(ruta, archivo.buffer, detectado.mimeType)
      rutaSubida = ruta

      const documento = await db.consultarUno(
        `INSERT INTO documentos (edicion_id, ${duenio.columna}, tipo, ruta_storage, mime_type, tamano_bytes)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${COLUMNAS_PUBLICAS}`,
        [ctx.edicionId, duenio.id, tipo, ruta, detectado.mimeType, archivo.size],
        c,
      )

      // Un documento nuevo vuelve a dejar al jugador pendiente de revisión
      if (!esDt) {
        await db.consultar(`UPDATE jugadores SET estado = 'pendiente' WHERE id = $1 AND estado <> 'pendiente'`, [jugadorId], c)
      }

      await registrarEvento(c, {
        edicionId: ctx.edicionId,
        actorTipo: 'responsable',
        accion: anterior ? 'reemplazar_documento' : 'subir_documento',
        entidad: 'documento',
        entidadId: documento.id,
        estadoNuevo: documento.estado,
        metadata: { inscripcionId, tipo, sustituye: anterior?.id ?? null },
      })

      return documento
    })
  } catch (error) {
    if (rutaSubida) await storage.eliminar([rutaSubida]).catch(() => {})
    throw error
  }
}

const subirDocumentoJugador = (inscripcionId, jugadorId, tipo, archivo) =>
  guardarDocumento({ inscripcionId, jugadorId, esDt: false, tipo, archivo })

const subirIdentificacionDt = (inscripcionId, archivo) =>
  guardarDocumento({ inscripcionId, esDt: true, tipo: 'identificacion_oficial', archivo })

/**
 * BR-DOC-06: URL firmada de corta duración para que Registro vea un documento.
 * Cada consulta queda en la auditoría (son datos de menores).
 */
const obtenerUrlDocumento = async (documentoId, usuario) => {
  const documento = await db.consultarUno('SELECT id, edicion_id, ruta_storage FROM documentos WHERE id = $1', [documentoId])
  if (!documento) throw new AppError(404, 'DOCUMENTO_NO_ENCONTRADO', 'El documento no existe')

  const url = await storage.urlFirmada(documento.rutaStorage, SEGUNDOS_URL_FIRMADA)

  await registrarEvento(undefined, {
    edicionId: documento.edicionId,
    actorTipo: 'usuario',
    actorUsuarioId: usuario.id,
    accion: 'ver_documento',
    entidad: 'documento',
    entidadId: documento.id,
  })

  return { url, expiraEnSegundos: SEGUNDOS_URL_FIRMADA }
}

module.exports = { subirDocumentoJugador, subirIdentificacionDt, obtenerUrlDocumento, SEGUNDOS_URL_FIRMADA }
