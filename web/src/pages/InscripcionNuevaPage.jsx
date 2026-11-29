import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { crearInscripcion } from '../api/endpoints'
import { guardarInscripcionActual } from '../api/sesion'
import { useEdicionActiva } from '../hooks/useEdicionActiva'
import { formatearFecha, formatearPrecio, nombreRama, rangoAnios, situacionInscripciones } from '../utils/formato'
import { validarAdultos, validarEquipo } from '../utils/validacion'
import Campo from '../components/form/Campo'
import PasosInscripcion from '../components/PasosInscripcion'
import CodigoAcceso from '../components/CodigoAcceso'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'

const ADULTO_VACIO = { nombreCompleto: '', email: '', telefono: '' }

export default function InscripcionNuevaPage() {
  const { estado, edicion, error, reintentar } = useEdicionActiva()
  const [creada, setCreada] = useState(null)

  if (creada) return <InscripcionCreada {...creada} />

  return (
    <section className="container seccion-formulario" aria-labelledby="titulo-inscripcion">
      <span className="eyebrow">Inscripción {edicion ? `· ${edicion.nombre}` : ''}</span>
      <h1 id="titulo-inscripcion">Inscribe a tu equipo</h1>

      {estado === 'cargando' && <Cargando texto="Consultando la edición…" />}
      {estado === 'error' && <ErrorCarga mensaje={error.message} onReintentar={reintentar} />}
      {estado === 'sin-edicion' && <Cerradas texto="Por ahora no hay una edición con inscripciones abiertas." />}
      {estado === 'listo' && <SegunFechas edicion={edicion} onCreada={setCreada} />}
    </section>
  )
}

function SegunFechas({ edicion, onCreada }) {
  const situacion = situacionInscripciones(edicion)
  if (situacion === 'por-abrir')
    return <Cerradas texto={`Las inscripciones abren el ${formatearFecha(edicion.inscripcionesAbren)}.`} />
  if (situacion === 'cerradas')
    return <Cerradas texto={`Las inscripciones cerraron el ${formatearFecha(edicion.inscripcionesCierran)}.`} />
  return <FormularioInscripcion edicion={edicion} onCreada={onCreada} />
}

function Cerradas({ texto }) {
  return (
    <div className="aviso aviso--info" role="status">
      <p>{texto}</p>
      <Link to="/" className="btn btn-ghost">
        Volver al inicio
      </Link>
    </div>
  )
}

function FormularioInscripcion({ edicion, onCreada }) {
  const [paso, setPaso] = useState(0)
  const [equipo, setEquipo] = useState({ nombre: '', institucion: '', ciudad: 'Mérida', categoriaId: '' })
  const [responsable, setResponsable] = useState(ADULTO_VACIO)
  const [dt, setDt] = useState(ADULTO_VACIO)
  const [dtEsResponsable, setDtEsResponsable] = useState(true)
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [enfoque, setEnfoque] = useState({ n: 0, destino: null })
  const formulario = useRef(null)

  // Accesibilidad: al cambiar de paso se enfoca su título; si hay errores, el primer campo inválido.
  useEffect(() => {
    if (!enfoque.destino || !formulario.current) return
    const objetivo =
      enfoque.destino === 'error'
        ? formulario.current.querySelector('[aria-invalid="true"]')
        : formulario.current.querySelector('h2')
    objetivo?.focus()
  }, [enfoque])

  const enfocar = (destino) => setEnfoque((e) => ({ n: e.n + 1, destino }))
  const cambiar = (setter, campo) => (evento) => setter((actual) => ({ ...actual, [campo]: evento.target.value }))

  function continuar(evento) {
    evento.preventDefault()
    const encontrados = validarEquipo(equipo)
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return enfocar('error')
    setPaso(1)
    enfocar('titulo')
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (enviando) return
    const encontrados = validarAdultos({ responsable, dt, dtEsResponsable })
    setErrores(encontrados)
    setErrorGeneral(null)
    if (Object.keys(encontrados).length > 0) return enfocar('error')

    setEnviando(true)
    try {
      const { inscripcion, codigoAcceso } = await crearInscripcion({
        equipo,
        responsable,
        ...(dtEsResponsable ? {} : { dt }),
      })
      guardarInscripcionActual({ id: inscripcion.id, codigo: codigoAcceso })
      onCreada({ inscripcion, codigoAcceso })
    } catch (error) {
      manejarError(error)
    } finally {
      setEnviando(false)
    }
  }

  function manejarError(error) {
    let campos = {}
    if (error.esValidacion) campos = error.campos
    else if (error.codigo === 'EQUIPO_DUPLICADO') campos = { 'equipo.nombre': error.message }
    else if (error.codigo === 'CATEGORIA_INVALIDA') campos = { 'equipo.categoriaId': error.message }

    if (Object.keys(campos).length === 0) {
      setErrorGeneral(error.message)
      return
    }
    setErrores(campos)
    // Si el error es de un dato del primer paso, se regresa ahí para corregirlo.
    if (Object.keys(campos).some((c) => c.startsWith('equipo.'))) setPaso(0)
    enfocar('error')
  }

  const categoria = edicion.categorias.find((c) => c.id === equipo.categoriaId)

  return (
    <>
      <PasosInscripcion actual={paso} />
      <p className="nota">
        Los campos con <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> son obligatorios.
      </p>

      {errorGeneral && (
        <div className="aviso aviso--peligro" role="alert">
          <p>{errorGeneral}</p>
        </div>
      )}

      <div ref={formulario}>
        {paso === 0 && (
          <form className="formulario" onSubmit={continuar} noValidate>
            <h2 tabIndex={-1}>Datos del equipo</h2>
            <Campo etiqueta="Nombre del equipo" error={errores['equipo.nombre']}>
              {(props) => <input {...props} type="text" autoComplete="off" maxLength={80} value={equipo.nombre} onChange={cambiar(setEquipo, 'nombre')} />}
            </Campo>
            <Campo etiqueta="Institución o colegio" error={errores['equipo.institucion']}>
              {(props) => (
                <input {...props} type="text" autoComplete="organization" maxLength={120} value={equipo.institucion} onChange={cambiar(setEquipo, 'institucion')} />
              )}
            </Campo>
            <Campo etiqueta="Ciudad" error={errores['equipo.ciudad']}>
              {(props) => <input {...props} type="text" autoComplete="address-level2" maxLength={80} value={equipo.ciudad} onChange={cambiar(setEquipo, 'ciudad')} />}
            </Campo>

            <fieldset className={`opciones${errores['equipo.categoriaId'] ? ' opciones--error' : ''}`}>
              <legend className="campo__etiqueta">
                Categoría <span aria-hidden="true">*</span>
              </legend>
              <div className="opciones__lista">
                {edicion.categorias.map((c) => (
                  <label key={c.id} className="opcion">
                    <input
                      type="radio"
                      name="categoria"
                      value={c.id}
                      checked={equipo.categoriaId === c.id}
                      onChange={cambiar(setEquipo, 'categoriaId')}
                      aria-invalid={errores['equipo.categoriaId'] ? true : undefined}
                    />
                    <span className="opcion__contenido">
                      <span className="opcion__titulo">
                        {c.nombre} <span className="etiqueta">{nombreRama(c.rama)}</span>
                      </span>
                      <span className="opcion__detalle">
                        {rangoAnios(c.anioNacimientoDesde, c.anioNacimientoHasta)} · de {c.minJugadores} a {c.maxJugadores} jugadores ·{' '}
                        {formatearPrecio(c.precioCentavos, c.moneda)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {errores['equipo.categoriaId'] && <p className="campo__error">{errores['equipo.categoriaId']}</p>}
            </fieldset>

            <div className="formulario__acciones">
              <span />
              <button type="submit" className="btn btn-primary">
                Continuar
              </button>
            </div>
          </form>
        )}

        {paso === 1 && (
          <form className="formulario" onSubmit={enviar} noValidate>
            <h2 tabIndex={-1}>Responsable y director técnico</h2>
            <p className="campo__ayuda">
              Equipo <strong>{equipo.nombre}</strong> · {categoria?.nombre}
            </p>

            <fieldset className="grupo">
              <legend>Responsable de la inscripción</legend>
              <DatosAdulto adulto={responsable} setAdulto={setResponsable} prefijo="responsable" errores={errores} />
            </fieldset>

            <label className="casilla">
              <input type="checkbox" checked={dtEsResponsable} onChange={(e) => setDtEsResponsable(e.target.checked)} />
              <span>El responsable también es el director técnico (DT)</span>
            </label>

            {!dtEsResponsable && (
              <fieldset className="grupo">
                <legend>Director técnico (DT)</legend>
                <DatosAdulto adulto={dt} setAdulto={setDt} prefijo="dt" errores={errores} />
              </fieldset>
            )}

            <div className="formulario__acciones">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setPaso(0)
                  enfocar('titulo')
                }}
              >
                Atrás
              </button>
              <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
                {enviando ? 'Registrando…' : 'Registrar equipo'}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  )
}

function DatosAdulto({ adulto, setAdulto, prefijo, errores }) {
  const cambiar = (campo) => (e) => setAdulto((a) => ({ ...a, [campo]: e.target.value }))
  return (
    <>
      <Campo etiqueta="Nombre completo" error={errores[`${prefijo}.nombreCompleto`]}>
        {(props) => <input {...props} type="text" autoComplete="name" maxLength={120} value={adulto.nombreCompleto} onChange={cambiar('nombreCompleto')} />}
      </Campo>
      <Campo etiqueta="Correo electrónico" error={errores[`${prefijo}.email`]}>
        {(props) => <input {...props} type="email" autoComplete="email" inputMode="email" value={adulto.email} onChange={cambiar('email')} />}
      </Campo>
      <Campo etiqueta="Teléfono" ayuda="10 dígitos, por ejemplo 999 123 4567." error={errores[`${prefijo}.telefono`]}>
        {(props) => <input {...props} type="tel" autoComplete="tel-national" inputMode="tel" value={adulto.telefono} onChange={cambiar('telefono')} />}
      </Campo>
    </>
  )
}

function InscripcionCreada({ inscripcion, codigoAcceso }) {
  const [guardado, setGuardado] = useState(false)
  const navegar = useNavigate()
  const titulo = useRef(null)

  useEffect(() => titulo.current?.focus(), [])

  return (
    <section className="container seccion-formulario" aria-labelledby="titulo-creada">
      <PasosInscripcion actual={2} />
      <h1 id="titulo-creada" tabIndex={-1} ref={titulo}>
        ¡{inscripcion.equipo.nombre} quedó registrado!
      </h1>
      <p className="lead">Tu inscripción está en borrador. Sigue con los jugadores y sus documentos cuando quieras.</p>

      <CodigoAcceso codigo={codigoAcceso} />

      <div className="aviso aviso--advertencia" role="note">
        <p>
          <strong>Guarda este código ahora.</strong> Es la única forma de volver a entrar a tu inscripción y no podremos
          recuperarlo si lo pierdes.
        </p>
      </div>

      <label className="casilla">
        <input type="checkbox" checked={guardado} onChange={(e) => setGuardado(e.target.checked)} />
        <span>Ya guardé mi código en un lugar seguro</span>
      </label>

      <div className="formulario__acciones">
        <span />
        <button type="button" className="btn btn-primary" disabled={!guardado} onClick={() => navegar('/mi-inscripcion')}>
          Continuar con los jugadores
        </button>
      </div>
    </section>
  )
}
