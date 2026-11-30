import { useState } from 'react'
import { simularPago } from '../../api/endpoints'
import { formatearFechaHora, formatearPrecio } from '../../utils/formato'
import Insignia from '../Insignia'
import { ESTADOS_PAGO } from './EstadoActual'

/**
 * Pago de la inscripción. Es SIMULADO (BR-PAY-09): en producción se cobraría con tarjeta o SPEI.
 * Repetirlo no cobra dos veces: la API es idempotente (BR-PAY-04).
 */
export default function PagoInscripcion({ pago, onPagado }) {
  const [pagando, setPagando] = useState(false)
  const [error, setError] = useState(null)
  const info = ESTADOS_PAGO[pago.estado]

  async function pagar() {
    if (pagando) return
    setPagando(true)
    setError(null)
    try {
      await simularPago()
      await onPagado()
    } catch (e) {
      setError(e.message)
    } finally {
      setPagando(false)
    }
  }

  return (
    <section className="ficha__bloque" aria-labelledby="titulo-pago">
      <div className="bloque-encabezado">
        <h2 id="titulo-pago">Pago de inscripción</h2>
        <Insignia texto={info.texto} tono={info.tono} />
      </div>
      <p className="pago__monto">{formatearPrecio(pago.montoCentavos, pago.moneda)}</p>

      {pago.estado === 'pendiente' ? (
        <>
          <p className="campo__ayuda">
            Pago simulado para la demostración: no se cobra nada. En la versión final se pagará con tarjeta o SPEI.
          </p>
          {error && (
            <p className="campo__error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn btn-accent" onClick={pagar} disabled={pagando} aria-busy={pagando}>
            {pagando ? 'Procesando pago…' : 'Pagar (simulado)'}
          </button>
        </>
      ) : (
        <>
          <p>
            {pago.estado === 'cortesia' ? 'El comité marcó esta inscripción como cortesía' : 'Pago recibido'}
            {pago.pagadoEn ? `: ${formatearFechaHora(pago.pagadoEn)}` : ''}
          </p>
          <p className="campo__ayuda">El pago no aprueba la inscripción: eso lo decide el comité al revisar los documentos.</p>
        </>
      )}
    </section>
  )
}
