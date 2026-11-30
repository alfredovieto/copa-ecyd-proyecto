import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { obtenerInscripcionPanel } from '../api/endpoints'
import { formatearFecha, formatearFechaHora, formatearPrecio } from '../utils/formato'
import { DOCUMENTOS_JUGADOR, ESTADOS_DOCUMENTO, ESTADOS_JUGADOR, MOTIVOS_RECHAZO } from '../utils/documentos'
import EstadoInscripcion, { ESTADOS } from '../components/EstadoInscripcion'
import Insignia from '../components/Insignia'
import { ESTADOS_PAGO } from '../components/inscripcion/EstadoActual'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'
import { useSesionPanel } from './SesionPanel'
import { ESTADOS_REVISABLES, puedeRevisar } from './permisos'
import AccionesInscripcion from './AccionesInscripcion'
import RevisionDocumento from './RevisionDocumento'

const ACCIONES = {
  crear_inscripcion: 'Creó la inscripción',
  agregar_jugador: 'Agregó un jugador',
  editar_jugador: 'Editó un jugador',
  eliminar_jugador: 'Eliminó un jugador',
  subir_documento: 'Subió un documento',
  reemplazar_documento: 'Reemplazó un documento',
  enviar_inscripcion: 'Envió la inscripción',
  pagar: 'Registró el pago',
  revisar_documento: 'Revisó un documento',
  cambiar_estado: 'Cambió el estado',
  seed: 'Cargó los datos de demostración',
}

const nombreEstado = (estado) => ESTADOS[estado]?.texto ?? ESTADOS_DOCUMENTO[estado]?.texto ?? estado

/** Hook compartido por el detalle (aquí en modo lectura; las acciones de revisión llegan en ECYD-42). */
export function useInscripcionPanel(id) {
  const [resultado, setResultado] = useState({ estado: 'cargando', inscripcion: null, error: null })

  useEffect(() => {
    let vigente = true
    obtenerInscripcionPanel(id)
      .then((inscripcion) => vigente && setResultado({ estado: 'listo', inscripcion, error: null }))
      .catch((error) => vigente && setResultado({ estado: 'error', inscripcion: null, error }))
    return () => {
      vigente = false
    }
  }, [id])

  const recargar = useCallback(async () => {
    const inscripcion = await obtenerInscripcionPanel(id)
    setResultado({ estado: 'listo', inscripcion, error: null })
    return inscripcion
  }, [id])

  return { ...resultado, recargar }
}

export default function PanelDetallePage() {
  const { id } = useParams()
  const { estado, inscripcion, error, recargar } = useInscripcionPanel(id)
  const { usuario } = useSesionPanel()
  const [aviso, setAviso] = useState('')
  const [errorRecarga, setErrorRecarga] = useState(null)

  // Después de cada revisión se recarga todo: el estado del jugador y del equipo lo calcula la API.
  const alCambiar = useCallback(
    async (mensaje) => {
      setAviso(mensaje)
      try {
        setErrorRecarga(null)
        await recargar()
      } catch (e) {
        setErrorRecarga(e.message)
      }
    },
    [recargar],
  )

  const revisor = puedeRevisar(usuario)
  const decidible = estado === 'listo' && ESTADOS_REVISABLES.includes(inscripcion.estado)

  return (
    <section className="container panel-seccion" aria-labelledby="titulo-detalle">
      <Link to="/panel" className="volver">
        ← Volver a la lista
      </Link>
      {estado === 'cargando' && <Cargando texto="Cargando la inscripción…" />}
      {estado === 'error' && (
        <>
          <h1 id="titulo-detalle">Inscripción</h1>
          <ErrorCarga mensaje={error.message} />
        </>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {aviso}
      </p>
      {errorRecarga && (
        <div className="aviso aviso--peligro" role="alert">
          <p>{errorRecarga}</p>
        </div>
      )}
      {estado === 'listo' && (
        <DetalleLectura
          inscripcion={inscripcion}
          acciones={<AccionesInscripcion inscripcion={inscripcion} onCambio={alCambiar} />}
          renderDocumento={
            revisor
              ? (documento, nombre) => (
                  <RevisionDocumento
                    key={`${documento.id}-${documento.estado}`}
                    documento={documento}
                    nombre={nombre}
                    puedeDecidir={decidible}
                    onCambio={alCambiar}
                  />
                )
              : null
          }
        />
      )}
      {estado === 'listo' && revisor && !decidible && (
        <p className="campo__ayuda">Los documentos solo se aprueban o rechazan con la inscripción enviada o en revisión.</p>
      )}
    </section>
  )
}

export function DetalleLectura({ inscripcion, acciones = null, renderDocumento = null }) {
  const { equipo, categoria, responsable, dt, jugadores, pago, historial = [] } = inscripcion
  const infoPago = pago ? ESTADOS_PAGO[pago.estado] : null

  return (
    <>
      <div className="ficha-encabezado">
        <div>
          <span className="eyebrow">
            {inscripcion.edicion.nombre} · {categoria.nombre}
          </span>
          <h1 id="titulo-detalle">{equipo.nombre}</h1>
          <p className="lead">
            {equipo.institucion} · {equipo.ciudad}
          </p>
        </div>
        <div className="insignias">
          <EstadoInscripcion estado={inscripcion.estado} />
          {infoPago ? <Insignia texto={infoPago.texto} tono={infoPago.tono} /> : <Insignia texto="Sin pago" tono="neutro" />}
        </div>
      </div>

      {acciones}

      <div className="panel-detalle">
        <section className="ficha__bloque" aria-labelledby="titulo-datos">
          <h2 id="titulo-datos">Datos del equipo</h2>
          <dl className="ficha__datos">
            <div>
              <dt>Responsable</dt>
              <dd>
                {responsable.nombreCompleto} · {responsable.email} · {responsable.telefono}
              </dd>
            </div>
            <div>
              <dt>Director técnico</dt>
              <dd>{dt.esResponsable ? 'El mismo responsable' : `${dt.nombreCompleto} · ${dt.email} · ${dt.telefono}`}</dd>
            </div>
            <div>
              <dt>Jugadores</dt>
              <dd>
                {jugadores.length} (de {categoria.minJugadores} a {categoria.maxJugadores})
              </dd>
            </div>
            <div>
              <dt>Pago</dt>
              <dd>
                {pago
                  ? `${formatearPrecio(pago.montoCentavos, pago.moneda)} · ${infoPago.texto}${pago.pagadoEn ? ` (${formatearFechaHora(pago.pagadoEn)})` : ''}`
                  : 'Se genera al enviar'}
              </dd>
            </div>
            {inscripcion.enviadaEn && (
              <div>
                <dt>Enviada</dt>
                <dd>{formatearFechaHora(inscripcion.enviadaEn)}</dd>
              </div>
            )}
            {inscripcion.motivoDecision && (
              <div>
                <dt>Mensaje al responsable</dt>
                <dd>{inscripcion.motivoDecision}</dd>
              </div>
            )}
          </dl>
          <div className="documentos-panel">
            <span className="documentos-panel__titulo">Identificación oficial del DT</span>
            <EstadoDoc documento={dt.identificacion} />
            {renderDocumento && dt.identificacion && renderDocumento(dt.identificacion, `identificación oficial de ${dt.nombreCompleto}`)}
          </div>
        </section>

        <section className="ficha__bloque" aria-labelledby="titulo-jugadores-panel">
          <h2 id="titulo-jugadores-panel">Jugadores y documentos</h2>
          {jugadores.length === 0 && <p className="campo__ayuda">Sin jugadores registrados.</p>}
          <ul className="jugadores">
            {jugadores.map((j) => {
              const info = ESTADOS_JUGADOR[j.estado] ?? ESTADOS_JUGADOR.pendiente
              const nombre = `${j.nombres} ${j.apellidos}`
              return (
                <li key={j.id} className="jugador">
                  <article aria-labelledby={`panel-jugador-${j.id}`}>
                    <div className="jugador__encabezado">
                      <h3 id={`panel-jugador-${j.id}`}>{nombre}</h3>
                      <Insignia texto={info.texto} tono={info.tono} />
                    </div>
                    <p className="jugador__datos">
                      {formatearFecha(`${j.fechaNacimiento}T12:00:00Z`)} · CURP {j.curp} · Tutor: {j.nombreTutor} ({j.telefonoTutor})
                    </p>
                    <ul className="documentos" aria-label={`Documentos de ${nombre}`}>
                      {DOCUMENTOS_JUGADOR.map(({ tipo, nombre: nombreDoc }) => {
                        const doc = j.documentos.find((d) => d.tipo === tipo)
                        return (
                          <li key={tipo} className="documento">
                            <div className="documento__encabezado">
                              <span className="documento__nombre">{nombreDoc}</span>
                              <EstadoDoc documento={doc} />
                            </div>
                            {renderDocumento && doc && renderDocumento(doc, `${nombreDoc.toLowerCase()} de ${nombre}`)}
                          </li>
                        )
                      })}
                    </ul>
                  </article>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="ficha__bloque" aria-labelledby="titulo-historial">
          <h2 id="titulo-historial">Historial</h2>
          {historial.length === 0 ? (
            <p className="campo__ayuda">Sin movimientos registrados.</p>
          ) : (
            <ol className="historial">
              {historial.map((e, i) => (
                <li key={`${e.creadoEn}-${i}`}>
                  <time dateTime={e.creadoEn}>{formatearFechaHora(e.creadoEn)}</time>
                  <span>
                    <strong>{e.actorNombre ?? (e.actorTipo === 'responsable' ? 'Responsable' : 'Sistema')}</strong>{' '}
                    {(ACCIONES[e.accion] ?? e.accion).toLowerCase()}
                    {e.estadoNuevo && e.accion === 'cambiar_estado' && `: ${nombreEstado(e.estadoPrevio)} → ${nombreEstado(e.estadoNuevo)}`}
                    {e.estadoNuevo && e.accion === 'revisar_documento' && `: ${nombreEstado(e.estadoNuevo)}`}
                    {e.motivo && ` — “${e.motivo}”`}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  )
}

function EstadoDoc({ documento }) {
  if (!documento) return <Insignia texto="No subido" tono="advertencia" />
  const info = ESTADOS_DOCUMENTO[documento.estado]
  return (
    <span className="estado-doc">
      <Insignia texto={info.texto} tono={info.tono} />
      {documento.estado === 'rechazado' && (
        <span className="estado-doc__motivo">
          {MOTIVOS_RECHAZO[documento.motivoRechazo] ?? documento.motivoRechazo}
          {documento.comentarioRechazo ? `: ${documento.comentarioRechazo}` : ''}
        </span>
      )}
    </span>
  )
}
