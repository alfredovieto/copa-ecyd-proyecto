import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { accederConCodigo, obtenerMiInscripcion, subirIdentificacionDt } from '../api/endpoints'
import { obtenerInscripcionActual, olvidarInscripcionActual } from '../api/sesion'
import { formatearPrecio } from '../utils/formato'
import Campo from '../components/form/Campo'
import CodigoAcceso from '../components/CodigoAcceso'
import EstadoInscripcion from '../components/EstadoInscripcion'
import PasosInscripcion from '../components/PasosInscripcion'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'
import SeccionJugadores from '../components/inscripcion/SeccionJugadores'
import FilaDocumento from '../components/inscripcion/FilaDocumento'
import { DOCUMENTO_DT } from '../utils/documentos'

export default function MiInscripcionPage() {
  const [sesion, setSesion] = useState(() => obtenerInscripcionActual())
  const [aviso, setAviso] = useState(null)

  const salir = useCallback((mensaje = null) => {
    olvidarInscripcionActual()
    setSesion(null)
    setAviso(mensaje)
  }, [])

  return (
    <section className="container seccion-formulario" aria-labelledby="titulo-mi-inscripcion">
      {sesion ? (
        <DetalleInscripcion sesion={sesion} onSalir={salir} />
      ) : (
        <EntrarConCodigo aviso={aviso} onEntrar={() => setSesion(obtenerInscripcionActual())} />
      )}
    </section>
  )
}

function EntrarConCodigo({ aviso, onEntrar }) {
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento) {
    evento.preventDefault()
    if (enviando) return
    if (!codigo.trim()) {
      setError('Escribe tu código de acceso')
      return
    }
    setEnviando(true)
    setError(null)
    try {
      await accederConCodigo(codigo)
      onEntrar()
    } catch (e) {
      setError(e.campos?.codigo ?? e.message)
      setEnviando(false)
    }
  }

  return (
    <>
      <span className="eyebrow">Mi inscripción</span>
      <h1 id="titulo-mi-inscripcion">Entra con tu código de acceso</h1>
      <p className="lead">Es el código que recibiste al registrar a tu equipo. Con él continúas la inscripción donde la dejaste.</p>

      {aviso && (
        <div className="aviso aviso--info" role="status">
          <p>{aviso}</p>
        </div>
      )}

      <form className="formulario" onSubmit={entrar} noValidate>
        <Campo etiqueta="Código de acceso" ayuda="Puedes pegarlo tal como lo guardaste." error={error}>
          {(props) => (
            <input
              {...props}
              type="text"
              className="entrada-codigo"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          )}
        </Campo>
        <div className="formulario__acciones">
          <Link to="/inscripcion" className="btn btn-ghost">
            Registrar un equipo nuevo
          </Link>
          <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </div>
      </form>
    </>
  )
}

const EDITABLES = ['borrador', 'cambios_solicitados']

function DetalleInscripcion({ sesion, onSalir }) {
  const [resultado, setResultado] = useState({ estado: 'cargando', inscripcion: null, error: null })
  const [verCodigo, setVerCodigo] = useState(false)

  const manejarError = useCallback(
    (error) => {
      // El código guardado ya no corresponde (403) o la inscripción no existe (404): se pide de nuevo.
      if (error.status === 403 || error.status === 404) {
        onSalir('Tu código ya no da acceso a esta inscripción. Vuelve a escribirlo.')
        return
      }
      setResultado((r) => ({ ...r, estado: r.inscripcion ? 'listo' : 'error', error }))
    },
    [onSalir],
  )

  useEffect(() => {
    let vigente = true
    obtenerMiInscripcion()
      .then((inscripcion) => vigente && setResultado({ estado: 'listo', inscripcion, error: null }))
      .catch((error) => vigente && manejarError(error))
    return () => {
      vigente = false
    }
  }, [sesion, manejarError])

  // Recarga sin quitar la pantalla: se usa después de cada cambio para actualizar lo que falta.
  const recargar = useCallback(async () => {
    try {
      const inscripcion = await obtenerMiInscripcion()
      setResultado({ estado: 'listo', inscripcion, error: null })
    } catch (error) {
      manejarError(error)
    }
  }, [manejarError])

  if (resultado.estado === 'cargando') return <Cargando texto="Cargando tu inscripción…" />
  if (resultado.estado === 'error') return <ErrorCarga mensaje={resultado.error.message} />

  const { inscripcion } = resultado
  const { equipo, categoria, responsable, dt, pendientes } = inscripcion
  const editable = EDITABLES.includes(inscripcion.estado)

  return (
    <>
      <PasosInscripcion actual={editable ? (inscripcion.jugadores.length < categoria.minJugadores ? 2 : 3) : 4} />

      <div className="ficha-encabezado">
        <div>
          <span className="eyebrow">{inscripcion.edicion.nombre}</span>
          <h1 id="titulo-mi-inscripcion">{equipo.nombre}</h1>
          <p className="lead">
            {categoria.nombre} · {equipo.institucion} · {equipo.ciudad}
          </p>
        </div>
        <EstadoInscripcion estado={inscripcion.estado} />
      </div>

      {resultado.error && (
        <div className="aviso aviso--peligro" role="alert">
          <p>{resultado.error.message}</p>
        </div>
      )}
      {!editable && (
        <div className="aviso aviso--info" role="status">
          <p>Tu inscripción ya fue enviada: puedes consultarla, pero ya no editarla.</p>
        </div>
      )}

      <div className="ficha">
        {pendientes.length > 0 && editable && (
          <section className="ficha__bloque ficha__bloque--pendientes" aria-labelledby="titulo-pendientes">
            <h2 id="titulo-pendientes">Lo que falta para enviarla</h2>
            <ul className="lista-pendientes">
              {pendientes.map((p) => (
                <li key={`${p.codigo}-${p.jugadorId ?? ''}`}>{p.mensaje}</li>
              ))}
            </ul>
          </section>
        )}

        <SeccionJugadores inscripcion={inscripcion} editable={editable} onCambio={recargar} />

        <section className="ficha__bloque" aria-labelledby="titulo-adultos">
          <h2 id="titulo-adultos">Responsable y DT</h2>
          <dl className="ficha__datos">
            <div>
              <dt>Responsable</dt>
              <dd>
                {responsable.nombreCompleto}
                <br />
                {responsable.email} · {responsable.telefono}
              </dd>
            </div>
            <div>
              <dt>Director técnico</dt>
              <dd>{dt.esResponsable ? 'El mismo responsable' : `${dt.nombreCompleto} · ${dt.email}`}</dd>
            </div>
            <div>
              <dt>Inscripción</dt>
              <dd>{formatearPrecio(categoria.precioCentavos, categoria.moneda)}</dd>
            </div>
          </dl>
          <ul className="documentos" aria-label="Documento del director técnico">
            <FilaDocumento
              tipo={DOCUMENTO_DT.tipo}
              nombre={DOCUMENTO_DT.nombre}
              de={dt.nombreCompleto}
              documento={dt.identificacion}
              editable={editable}
              onSubir={async (archivo) => {
                await subirIdentificacionDt(archivo)
                await recargar()
              }}
            />
          </ul>
        </section>
      </div>

      <div className="formulario__acciones">
        <button type="button" className="btn btn-ghost" onClick={() => setVerCodigo((v) => !v)} aria-expanded={verCodigo}>
          {verCodigo ? 'Ocultar mi código' : 'Ver mi código'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onSalir('Saliste de tu inscripción en esta pestaña.')}>
          Salir de esta inscripción
        </button>
      </div>
      {verCodigo && <CodigoAcceso codigo={sesion.codigo} />}
    </>
  )
}
