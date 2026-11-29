import { Link } from 'react-router-dom'
import { useEdicionActiva } from '../hooks/useEdicionActiva'
import { useAhora } from '../hooks/useAhora'
import { formatearFecha, formatearFechaHora, situacionInscripciones } from '../utils/formato'
import CuentaRegresiva from '../components/CuentaRegresiva'
import TarjetaCategoria from '../components/TarjetaCategoria'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'
import { CONTACTO_EMAIL, DOCUMENTOS_REQUERIDOS, FORMATOS_ACEPTADOS, PASOS_INSCRIPCION, PILARES } from '../contenido/sitio'

export default function HomePage() {
  const { estado, edicion, error, reintentar } = useEdicionActiva()

  return (
    <>
      <Hero estado={estado} edicion={edicion} />

      <section className="seccion container" aria-labelledby="titulo-sobre">
        <EncabezadoSeccion numero="01" etiqueta="Sobre la copa" id="titulo-sobre" titulo="Cultivar virtudes en la vida, no solo habilidades en la cancha.">
          El ECYD es una organización internacional católica del Regnum Christi formada por adolescentes que hacen una
          alianza con Cristo y entre ellos. En la copa, cada partido es entrenamiento para el cuerpo, el alma y el carácter.
        </EncabezadoSeccion>
        <div className="pilares">
          {PILARES.map((p) => (
            <article className="pilar" key={p.titulo}>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="seccion seccion--suave" aria-labelledby="titulo-categorias">
        <div className="container">
          <EncabezadoSeccion numero="02" etiqueta="Categorías" id="titulo-categorias" titulo="Categorías de esta edición">
            Cada categoría define los años de nacimiento permitidos, el cupo de jugadores por equipo y el costo de
            inscripción.
          </EncabezadoSeccion>
          {estado === 'cargando' && <Cargando texto="Cargando las categorías…" />}
          {estado === 'error' && <ErrorCarga mensaje={error.message} onReintentar={reintentar} />}
          {estado === 'sin-edicion' && (
            <p className="lead">Las categorías se publican cuando abre la siguiente edición.</p>
          )}
          {estado === 'listo' && (
            <div className="categorias">
              {edicion.categorias.map((c) => (
                <TarjetaCategoria key={c.id} categoria={c} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="seccion container" aria-labelledby="titulo-pasos">
        <EncabezadoSeccion numero="03" etiqueta="Cómo inscribirte" id="titulo-pasos" titulo="Todo desde tu celular, en cuatro pasos.">
          Puedes avanzar por partes: con tu código de acceso regresas cuando quieras a completar lo que falte.
        </EncabezadoSeccion>
        <ol className="pasos">
          {PASOS_INSCRIPCION.map((p, i) => (
            <li className="paso" key={p.titulo}>
              <span className="paso__numero" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="seccion container" aria-labelledby="titulo-documentos">
        <EncabezadoSeccion numero="04" etiqueta="Documentos" id="titulo-documentos" titulo="Ten listos estos documentos.">
          {FORMATOS_ACEPTADOS}. El comité revisa cada documento y te avisa si alguno necesita corregirse.
        </EncabezadoSeccion>
        <ul className="lista-documentos">
          {DOCUMENTOS_REQUERIDOS.map((d, i) => (
            <li key={d.titulo}>
              <span className="lista-documentos__numero" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div>
                <p className="lista-documentos__titulo">{d.titulo}</p>
                <p className="lista-documentos__detalle">{d.detalle}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="seccion container" aria-labelledby="titulo-contacto">
        <EncabezadoSeccion numero="05" etiqueta="Contacto" id="titulo-contacto" titulo="¿Dudas sobre la inscripción?">
          Escríbele al comité organizador y te responderemos lo antes posible.
        </EncabezadoSeccion>
        <a className="btn btn-ghost" href={`mailto:${CONTACTO_EMAIL}`}>
          {CONTACTO_EMAIL}
        </a>
      </section>
    </>
  )
}

function EncabezadoSeccion({ numero, etiqueta, id, titulo, children }) {
  return (
    <div className="encabezado-seccion">
      <div>
        <span className="eyebrow">
          {numero} — {etiqueta}
        </span>
        <h2 id={id}>{titulo}</h2>
      </div>
      <p className="lead">{children}</p>
    </div>
  )
}

function Hero({ estado, edicion }) {
  const ahora = useAhora(30_000)
  const situacion = estado === 'listo' ? situacionInscripciones(edicion, ahora) : estado

  return (
    <section className="hero" aria-labelledby="titulo-hero">
      <div className="container hero__grid">
        <div>
          <span className="eyebrow">
            Mérida, Yucatán{edicion ? ` · Edición ${edicion.anio}` : ''}
          </span>
          <h1 id="titulo-hero" className="hero__titulo">
            {edicion?.nombre ?? 'Copa ECYD Mérida'}
          </h1>
          <p className="lead">
            Fútbol, fraternidad y formación. La copa regresa con la pasión del torneo de siempre y los valores del Regnum
            Christi.
          </p>
          <div className="actions hero__acciones">
            {situacion === 'abiertas' && (
              <Link to="/inscripcion" className="btn btn-primary">
                Inscribir a mi equipo
              </Link>
            )}
            <Link to="/mi-inscripcion" className="btn btn-ghost">
              Ya tengo un código
            </Link>
          </div>
        </div>

        <aside className="hero__tarjeta" aria-label="Periodo de inscripción">
          {estado === 'cargando' && <Cargando texto="Consultando la edición…" />}
          {estado === 'error' && <p>No pudimos consultar las fechas de inscripción.</p>}
          {situacion === 'sin-edicion' && (
            <>
              <h2 className="hero__tarjeta-titulo">Inscripciones cerradas</h2>
              <p>Por ahora no hay inscripciones abiertas. Vuelve pronto para la siguiente edición.</p>
            </>
          )}
          {situacion === 'por-abrir' && (
            <>
              <h2 className="hero__tarjeta-titulo">Las inscripciones abren pronto</h2>
              <CuentaRegresiva
                destino={edicion.inscripcionesAbren}
                etiqueta={`Las inscripciones abren el ${formatearFechaHora(edicion.inscripcionesAbren)}`}
              />
              <p>Abren el {formatearFecha(edicion.inscripcionesAbren)}.</p>
            </>
          )}
          {situacion === 'abiertas' && (
            <>
              <h2 className="hero__tarjeta-titulo">Inscripciones abiertas</h2>
              <CuentaRegresiva
                destino={edicion.inscripcionesCierran}
                etiqueta={`Las inscripciones cierran el ${formatearFechaHora(edicion.inscripcionesCierran)}`}
              />
              <p>Cierran el {formatearFecha(edicion.inscripcionesCierran)}.</p>
            </>
          )}
          {situacion === 'cerradas' && (
            <>
              <h2 className="hero__tarjeta-titulo">Inscripciones cerradas</h2>
              <p>El periodo de inscripción terminó el {formatearFecha(edicion.inscripcionesCierran)}.</p>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
