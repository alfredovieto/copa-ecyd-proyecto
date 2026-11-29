const db = require('../config/db')

/**
 * Registra un evento en eventos_auditoria. Recibe el cliente de la transacción para que
 * el cambio de estado y su evento se guarden juntos o no se guarde ninguno.
 * Nunca incluir datos personales en `metadata`.
 */
const registrarEvento = (
  cliente,
  { edicionId = null, actorTipo, actorUsuarioId = null, accion, entidad, entidadId, estadoPrevio = null, estadoNuevo = null, motivo = null, metadata = null },
) =>
  db.consultar(
    `INSERT INTO eventos_auditoria
       (edicion_id, actor_tipo, actor_usuario_id, accion, entidad, entidad_id, estado_previo, estado_nuevo, motivo, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [edicionId, actorTipo, actorUsuarioId, accion, entidad, entidadId, estadoPrevio, estadoNuevo, motivo, metadata],
    cliente,
  )

module.exports = { registrarEvento }
