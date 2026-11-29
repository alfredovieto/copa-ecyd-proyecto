const db = require('../config/db')
const AppError = require('../utils/AppError')
const { registrarEvento } = require('./auditoria')

const ESTADOS_PAGABLES = ['enviada', 'en_revision', 'cambios_solicitados', 'aprobada']
const COLUMNAS = 'id, monto_centavos, moneda, estado, pagado_en'

/**
 * Pago simulado (en producción lo confirmaría el webhook de Stripe).
 *  - BR-PAY-09: solo con la inscripción enviada o posterior, nunca en borrador.
 *  - BR-PAY-04: idempotente. Si ya está pagado, devuelve el mismo pago sin otro evento.
 *  - BR-PAY-03: pagar NO cambia el estado de la inscripción (pagar no es aprobar).
 */
const simularPago = (inscripcionId) =>
  db.transaccion(async (c) => {
    const inscripcion = await db.consultarUno(
      'SELECT id, edicion_id, estado FROM inscripciones WHERE id = $1 FOR UPDATE',
      [inscripcionId],
      c,
    )
    if (!ESTADOS_PAGABLES.includes(inscripcion.estado)) {
      throw new AppError(
        409,
        'PAGO_NO_DISPONIBLE',
        `El pago se habilita al enviar la inscripción (estado actual: ${inscripcion.estado})`,
      )
    }

    const pago = await db.consultarUno(`SELECT ${COLUMNAS} FROM pagos WHERE inscripcion_id = $1 FOR UPDATE`, [inscripcionId], c)
    if (pago.estado === 'pagado' || pago.estado === 'cortesia') {
      return { pago, yaEstabaPagado: true }
    }

    const pagado = await db.consultarUno(
      `UPDATE pagos SET estado = 'pagado', pagado_en = now() WHERE id = $1 RETURNING ${COLUMNAS}`,
      [pago.id],
      c,
    )

    await registrarEvento(c, {
      edicionId: inscripcion.edicionId,
      actorTipo: 'responsable',
      accion: 'pagar',
      entidad: 'pago',
      entidadId: pago.id,
      estadoPrevio: pago.estado,
      estadoNuevo: 'pagado',
      metadata: { inscripcionId, simulado: true, montoCentavos: pago.montoCentavos },
    })

    return { pago: pagado, yaEstabaPagado: false }
  })

module.exports = { simularPago }
