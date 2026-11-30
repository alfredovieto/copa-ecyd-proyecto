import { DOCUMENTOS_JUGADOR } from '../../utils/documentos'

const NOMBRE_DOC = Object.fromEntries(DOCUMENTOS_JUGADOR.map((d) => [d.tipo, d.nombre]))

/** Texto legible de cada pendiente que devuelve la API (PROYECTO.md §5.1) y a dónde lleva. */
export function describirPendiente(p, jugadores = []) {
  if (p.codigo === 'DOCUMENTOS_JUGADOR_FALTANTES') {
    const jugador = jugadores.find((j) => j.id === p.jugadorId)
    const nombre = jugador ? `${jugador.nombres} ${jugador.apellidos}` : 'un jugador'
    const docs = (p.faltantes ?? []).map((t) => NOMBRE_DOC[t] ?? t).join(', ')
    return { texto: `Documentos de ${nombre}: falta ${docs}`, destino: `jugador-${p.jugadorId}` }
  }
  if (p.codigo === 'JUGADORES_INSUFICIENTES' || p.codigo === 'JUGADORES_EXCEDIDOS') {
    return { texto: p.mensaje, destino: 'titulo-jugadores' }
  }
  if (p.codigo === 'IDENTIFICACION_DT_FALTANTE') {
    return { texto: 'Identificación oficial del director técnico', destino: 'documento-dt' }
  }
  return { texto: p.mensaje, destino: null }
}

/** Pendientes que impiden enviar. Aceptar el reglamento se hace en el propio envío. */
export const pendientesParaEnviar = (pendientes) => pendientes.filter((p) => p.codigo !== 'REGLAMENTO_NO_ACEPTADO')

function irA(evento, id) {
  const destino = document.getElementById(id)
  if (!destino) return
  evento.preventDefault()
  destino.scrollIntoView?.({ block: 'start' })
  destino.focus({ preventScroll: true })
}

/** Checklist de lo que falta, con enlace a cada pendiente (design-system §4, regla 2). */
export default function ListaPendientes({ pendientes, jugadores }) {
  const faltan = pendientesParaEnviar(pendientes)

  if (faltan.length === 0) {
    return (
      <section className="ficha__bloque ficha__bloque--listo" aria-labelledby="titulo-pendientes">
        <h2 id="titulo-pendientes">Todo listo para enviar</h2>
        <p>Ya están los jugadores y todos los documentos. Revisa los datos y envía la inscripción al final de la página.</p>
      </section>
    )
  }

  return (
    <section className="ficha__bloque ficha__bloque--pendientes" aria-labelledby="titulo-pendientes">
      <h2 id="titulo-pendientes">Lo que falta para enviarla ({faltan.length})</h2>
      <ul className="lista-pendientes">
        {faltan.map((p) => {
          const { texto, destino } = describirPendiente(p, jugadores)
          return (
            <li key={`${p.codigo}-${p.jugadorId ?? ''}`}>
              {destino ? (
                <a href={`#${destino}`} onClick={(e) => irA(e, destino)}>
                  {texto}
                </a>
              ) : (
                texto
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
