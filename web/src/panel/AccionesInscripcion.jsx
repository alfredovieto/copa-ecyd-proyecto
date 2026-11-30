import { useState } from 'react'
import { cambiarEstado } from '../api/endpoints'
import { ESTADOS } from '../components/EstadoInscripcion'
import { ACCIONES_ESTADO } from './permisos'

/**
 * Cambios de estado de la inscripción desde el panel. Solo se muestran las acciones que la API
 * permite para el estado actual y el rol del usuario (accionesDisponibles). Cada cambio pide
 * confirmación, y motivo cuando la regla lo exige (design-system §5, regla 5).
 */
export default function AccionesInscripcion({ inscripcion, onCambio }) {
  const acciones = inscripcion.accionesDisponibles ?? []
  const [elegida, setElegida] = useState(null) // { a, requiereMotivo }
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)

  if (acciones.length === 0) {
    return (
      <section className="ficha__bloque" aria-labelledby="titulo-acciones">
        <h2 id="titulo-acciones">Decisión</h2>
        <p className="campo__ayuda">
          No hay acciones disponibles para tu rol con la inscripción en estado "{ESTADOS[inscripcion.estado]?.texto ?? inscripcion.estado}".
        </p>
      </section>
    )
  }

  function elegir(accion) {
    setElegida(accion)
    setMotivo('')
    setError(null)
  }

  async function confirmar(evento) {
    evento.preventDefault()
    if (enviando) return
    if (elegida.requiereMotivo && !motivo.trim()) {
      setError({ mensaje: 'Escribe el motivo: el responsable lo verá en su inscripción.' })
      return
    }
    setEnviando(true)
    setError(null)
    try {
      const actualizada = await cambiarEstado(inscripcion.id, elegida.a, motivo.trim() || undefined)
      setElegida(null)
      await onCambio(`Inscripción en estado "${ESTADOS[actualizada.estado]?.texto ?? actualizada.estado}".`, actualizada)
    } catch (e) {
      setError({ mensaje: e.message, detalles: Array.isArray(e.detalles) ? e.detalles : [] })
    } finally {
      setEnviando(false)
    }
  }

  const info = elegida ? ACCIONES_ESTADO[elegida.a] : null

  return (
    <section className="ficha__bloque" aria-labelledby="titulo-acciones">
      <h2 id="titulo-acciones">Decisión</h2>
      <div className="actions">
        {acciones.map((accion) => {
          const datos = ACCIONES_ESTADO[accion.a] ?? { boton: accion.a, tono: 'secundario' }
          const clase = datos.tono === 'primario' ? 'btn-primary' : datos.tono === 'peligro' ? 'btn-ghost btn--peligro' : 'btn-ghost'
          return (
            <button
              key={accion.a}
              type="button"
              className={`btn btn--chico ${clase}`}
              onClick={() => elegir(accion)}
              aria-pressed={elegida?.a === accion.a}
              disabled={enviando}
            >
              {datos.boton}
            </button>
          )
        })}
      </div>

      {elegida && (
        <form className="confirmacion" onSubmit={confirmar} aria-label={`Confirmar: ${info.boton}`} noValidate>
          <p>
            <strong>¿{info.boton}?</strong> {info.confirmar}
          </p>
          {elegida.requiereMotivo && (
            <label className="filtro" htmlFor="motivo-transicion">
              <span>Motivo (obligatorio)</span>
              <textarea id="motivo-transicion" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </label>
          )}
          <div className="actions">
            <button type="button" className="btn btn-ghost btn--chico" onClick={() => setElegida(null)} disabled={enviando}>
              No, regresar
            </button>
            <button type="submit" className="btn btn-primary btn--chico" disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Guardando…' : `Sí, ${info.boton.charAt(0).toLowerCase()}${info.boton.slice(1)}`}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="aviso aviso--peligro" role="alert">
          <p>{error.mensaje}</p>
          {error.detalles?.length > 0 && (
            <ul className="lista-pendientes">
              {error.detalles.map((d) => (
                <li key={d.codigo}>{d.mensaje}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
