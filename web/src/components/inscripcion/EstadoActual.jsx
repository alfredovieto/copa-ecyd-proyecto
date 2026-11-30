import EstadoInscripcion from '../EstadoInscripcion'
import Insignia from '../Insignia'
import { formatearFechaHora, formatearPrecio } from '../../utils/formato'

const EXPLICACION = {
  borrador: 'Tu inscripción está en borrador: completa lo que falta y envíala.',
  enviada: 'Recibimos tu inscripción. El comité la revisará pronto.',
  en_revision: 'El comité está revisando a tus jugadores y sus documentos.',
  cambios_solicitados: 'El comité pidió cambios. Corrige lo que se indica y vuelve a enviarla.',
  aprobada: '¡Tu equipo quedó inscrito en la copa!',
  rechazada: 'La inscripción fue rechazada.',
  cancelada: 'La inscripción fue cancelada.',
}

export const ESTADOS_PAGO = {
  pendiente: { texto: 'Pago pendiente', tono: 'advertencia' },
  pagado: { texto: 'Pagado', tono: 'exito' },
  cortesia: { texto: 'Cortesía', tono: 'exito' },
}

/**
 * Estado administrativo y estado de pago, siempre separados: pagar no es aprobar
 * (BR-PAY-03, design-system §5 regla 4).
 */
export default function EstadoActual({ inscripcion }) {
  const { estado, pago, motivoDecision, enviadaEn, categoria } = inscripcion
  const tonoAviso = { cambios_solicitados: 'advertencia', aprobada: 'exito', rechazada: 'peligro' }[estado] ?? 'info'
  const infoPago = pago ? ESTADOS_PAGO[pago.estado] : null

  return (
    <section className={`ficha__bloque estado-actual estado-actual--${tonoAviso}`} aria-labelledby="titulo-estado">
      <h2 id="titulo-estado" tabIndex={-1}>
        Estado de tu inscripción
      </h2>
      <dl className="estado-actual__lista">
        <div>
          <dt>Inscripción</dt>
          <dd>
            <EstadoInscripcion estado={estado} />
          </dd>
        </div>
        <div>
          <dt>Pago</dt>
          <dd>
            {infoPago ? (
              <Insignia texto={infoPago.texto} tono={infoPago.tono} />
            ) : (
              <span className="campo__ayuda">Se habilita al enviar ({formatearPrecio(categoria.precioCentavos, categoria.moneda)})</span>
            )}
          </dd>
        </div>
      </dl>
      <p>{EXPLICACION[estado] ?? ''}</p>
      {motivoDecision && ['cambios_solicitados', 'rechazada'].includes(estado) && (
        <p className="estado-actual__motivo">
          <strong>Mensaje del comité:</strong> {motivoDecision}
        </p>
      )}
      {enviadaEn && <p className="campo__ayuda">Enviada: {formatearFechaHora(enviadaEn)}</p>}
    </section>
  )
}
