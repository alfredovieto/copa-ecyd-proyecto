import { useState } from 'react'
import { enviarInscripcion } from '../../api/endpoints'
import { describirPendiente, pendientesParaEnviar } from './ListaPendientes'

export const VERSION_REGLAMENTO = 'reglamento-2027-v1'

/**
 * Último paso: aceptar el reglamento y enviar (borrador o cambios_solicitados → enviada).
 * El botón se bloquea mientras se envía: nunca doble envío (design-system §4, regla 5).
 */
export default function EnvioInscripcion({ inscripcion, onEnviada }) {
  const [acepta, setAcepta] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const faltan = pendientesParaEnviar(inscripcion.pendientes)
  const reenvio = inscripcion.estado === 'cambios_solicitados'

  async function enviar(evento) {
    evento.preventDefault()
    if (enviando || faltan.length > 0) return
    if (!acepta) {
      setError({ mensaje: 'Para enviar necesitas aceptar el reglamento.' })
      return
    }
    setEnviando(true)
    setError(null)
    try {
      await enviarInscripcion({ aceptaReglamento: true, versionReglamento: VERSION_REGLAMENTO })
      await onEnviada()
    } catch (e) {
      // 422: a la API le falta algo (por ejemplo, alguien borró un documento en otra pestaña)
      const detalles = e.codigo === 'INSCRIPCION_INCOMPLETA' && Array.isArray(e.detalles) ? e.detalles : []
      setError({ mensaje: e.message, detalles })
      setEnviando(false)
    }
  }

  return (
    <section className="ficha__bloque" aria-labelledby="titulo-envio">
      <h2 id="titulo-envio">{reenvio ? 'Volver a enviar la inscripción' : 'Enviar la inscripción'}</h2>
      {faltan.length > 0 ? (
        <p className="campo__ayuda">
          Completa lo que falta ({faltan.length} {faltan.length === 1 ? 'pendiente' : 'pendientes'}) para poder enviarla.
        </p>
      ) : (
        <p>Al enviarla, el comité revisa los documentos y se habilita el pago.</p>
      )}

      <form className="envio" onSubmit={enviar} noValidate>
        <label className="casilla">
          <input
            type="checkbox"
            checked={acepta}
            onChange={(e) => setAcepta(e.target.checked)}
            disabled={faltan.length > 0}
          />
          <span>
            Leí y acepto el reglamento de la {inscripcion.edicion.nombre}, y confirmo que los datos y documentos son correctos.
          </span>
        </label>

        {error && (
          <div className="aviso aviso--peligro" role="alert">
            <p>{error.mensaje}</p>
            {error.detalles?.length > 0 && (
              <ul className="lista-pendientes">
                {error.detalles.map((d) => (
                  <li key={`${d.codigo}-${d.jugadorId ?? ''}`}>{describirPendiente(d, inscripcion.jugadores).texto}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={enviando || faltan.length > 0} aria-busy={enviando}>
          {enviando ? 'Enviando…' : reenvio ? 'Volver a enviar' : 'Enviar inscripción'}
        </button>
      </form>
    </section>
  )
}
