import { useState } from 'react'
import { agregarJugador, editarJugador, eliminarJugador, subirDocumentoJugador } from '../../api/endpoints'
import { formatearFecha } from '../../utils/formato'
import { DOCUMENTOS_JUGADOR, ESTADOS_JUGADOR } from '../../utils/documentos'
import Insignia from '../Insignia'
import FilaDocumento from './FilaDocumento'
import FormularioJugador from './FormularioJugador'

/**
 * Jugadores del equipo con sus documentos: alta, edición, baja y subida de archivos.
 * Tras cada cambio se recarga la inscripción (`onCambio`) para actualizar lo que falta.
 */
export default function SeccionJugadores({ inscripcion, editable, onCambio }) {
  const { categoria, jugadores } = inscripcion
  const [modo, setModo] = useState(null) // null | { tipo: 'nuevo' } | { tipo: 'editar', jugador }
  const [porEliminar, setPorEliminar] = useState(null)
  const [aviso, setAviso] = useState('')
  const [errorEliminar, setErrorEliminar] = useState(null)
  const lleno = jugadores.length >= categoria.maxJugadores

  async function guardar(cuerpo) {
    if (modo.tipo === 'editar') await editarJugador(modo.jugador.id, cuerpo)
    else await agregarJugador(cuerpo)
    setAviso(`${cuerpo.nombres} ${cuerpo.apellidos} ${modo.tipo === 'editar' ? 'actualizado' : 'agregado'}.`)
    setModo(null)
    await onCambio()
  }

  async function eliminar(jugador) {
    setErrorEliminar(null)
    try {
      await eliminarJugador(jugador.id)
      setPorEliminar(null)
      setAviso(`${jugador.nombres} ${jugador.apellidos} eliminado.`)
      await onCambio()
    } catch (error) {
      setErrorEliminar(error.message)
    }
  }

  async function subir(jugador, tipo, archivo) {
    await subirDocumentoJugador(jugador.id, tipo, archivo)
    await onCambio()
  }

  return (
    <section className="ficha__bloque" aria-labelledby="titulo-jugadores">
      <div className="bloque-encabezado">
        <h2 id="titulo-jugadores" tabIndex={-1}>
          Jugadores
        </h2>
        <span className={`contador${jugadores.length < categoria.minJugadores ? ' contador--falta' : ''}`}>
          {jugadores.length} de {categoria.maxJugadores} · mínimo {categoria.minJugadores}
        </span>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {aviso}
      </p>

      {jugadores.length === 0 && !modo && <p className="campo__ayuda">Todavía no hay jugadores. Agrega al primero para empezar.</p>}

      <ul className="jugadores">
        {jugadores.map((j) => {
          const estado = ESTADOS_JUGADOR[j.estado] ?? ESTADOS_JUGADOR.pendiente
          const nombre = `${j.nombres} ${j.apellidos}`
          if (modo?.tipo === 'editar' && modo.jugador.id === j.id) {
            return (
              <li key={j.id}>
                <FormularioJugador categoria={categoria} jugador={j} onGuardar={guardar} onCancelar={() => setModo(null)} />
              </li>
            )
          }
          return (
            <li key={j.id} className="jugador">
              <article aria-labelledby={`jugador-${j.id}`}>
                <div className="jugador__encabezado">
                  <h3 id={`jugador-${j.id}`} tabIndex={-1}>
                    {nombre}
                    {j.numeroCamiseta !== null && j.numeroCamiseta !== undefined && (
                      <span className="jugador__camiseta"> · #{j.numeroCamiseta}</span>
                    )}
                  </h3>
                  <Insignia texto={estado.texto} tono={estado.tono} />
                </div>
                <p className="jugador__datos">
                  {formatearFecha(`${j.fechaNacimiento}T12:00:00Z`)} · CURP {j.curp} · Tutor: {j.nombreTutor}
                </p>

                <ul className="documentos" aria-label={`Documentos de ${nombre}`}>
                  {DOCUMENTOS_JUGADOR.map(({ tipo, nombre: nombreDoc }) => (
                    <FilaDocumento
                      key={tipo}
                      tipo={tipo}
                      nombre={nombreDoc}
                      de={nombre}
                      documento={j.documentos.find((d) => d.tipo === tipo)}
                      editable={editable}
                      onSubir={(archivo) => subir(j, tipo, archivo)}
                    />
                  ))}
                </ul>

                {editable && porEliminar !== j.id && (
                  <div className="jugador__acciones">
                    <button
                      type="button"
                      className="btn btn-ghost btn--chico"
                      aria-label={`Editar a ${nombre}`}
                      onClick={() => setModo({ tipo: 'editar', jugador: j })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn--chico btn--peligro"
                      aria-label={`Eliminar a ${nombre}`}
                      onClick={() => setPorEliminar(j.id)}
                    >
                      Eliminar
                    </button>
                  </div>
                )}
                {porEliminar === j.id && (
                  <div className="aviso aviso--peligro" role="alertdialog" aria-label={`Confirmar eliminación de ${nombre}`}>
                    <p>¿Eliminar a {nombre} y sus documentos? Esta acción no se puede deshacer.</p>
                    {errorEliminar && <p className="campo__error">{errorEliminar}</p>}
                    <div className="actions">
                      <button type="button" className="btn btn-ghost btn--chico" onClick={() => setPorEliminar(null)}>
                        Cancelar
                      </button>
                      <button type="button" className="btn btn-primary btn--chico" onClick={() => eliminar(j)}>
                        Sí, eliminar
                      </button>
                    </div>
                  </div>
                )}
              </article>
            </li>
          )
        })}
      </ul>

      {modo?.tipo === 'nuevo' && <FormularioJugador categoria={categoria} onGuardar={guardar} onCancelar={() => setModo(null)} />}

      {editable && !modo && !lleno && (
        <button type="button" className="btn btn-primary" onClick={() => setModo({ tipo: 'nuevo' })}>
          Agregar jugador
        </button>
      )}
      {editable && lleno && <p className="campo__ayuda">Llegaste al máximo de {categoria.maxJugadores} jugadores de la categoría.</p>}
    </section>
  )
}
