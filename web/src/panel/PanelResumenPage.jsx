import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { obtenerDashboard } from '../api/endpoints'
import { formatearFecha, formatearPrecio } from '../utils/formato'
import EstadoInscripcion, { ESTADOS } from '../components/EstadoInscripcion'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'

/**
 * Resumen de la edición. Lo primero es lo pendiente por hacer, no un gráfico decorativo
 * (design-system §5, regla 2). Cada pendiente lleva a la lista ya filtrada.
 */
export default function PanelResumenPage() {
  const [resultado, setResultado] = useState({ estado: 'cargando', datos: null, error: null })
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    obtenerDashboard()
      .then((datos) => vigente && setResultado({ estado: 'listo', datos, error: null }))
      .catch((error) => vigente && setResultado({ estado: 'error', datos: null, error }))
    return () => {
      vigente = false
    }
  }, [intento])

  const reintentar = useCallback(() => {
    setResultado({ estado: 'cargando', datos: null, error: null })
    setIntento((n) => n + 1)
  }, [])

  return (
    <section className="container panel-seccion" aria-labelledby="titulo-resumen">
      <h1 id="titulo-resumen">Resumen</h1>
      {resultado.estado === 'cargando' && <Cargando texto="Cargando el resumen…" />}
      {resultado.estado === 'error' && <ErrorCarga mensaje={resultado.error.message} onReintentar={reintentar} />}
      {resultado.estado === 'listo' && <Resumen datos={resultado.datos} />}
    </section>
  )
}

function Resumen({ datos }) {
  const { edicion, totales, porEstado, porCategoria, documentosPorRevisar, pagos } = datos

  return (
    <>
      <section aria-labelledby="titulo-pendiente">
        <h2 id="titulo-pendiente" className="subtitulo">
          Pendiente por hacer
        </h2>
        <div className="indicadores">
          <Indicador valor={porEstado.enviada} etiqueta="Enviadas sin revisar" enlace="/panel?estado=enviada" textoEnlace="Ver enviadas" destacado />
          <Indicador valor={porEstado.en_revision} etiqueta="En revisión" enlace="/panel?estado=en_revision" textoEnlace="Ver en revisión" destacado />
          <Indicador valor={documentosPorRevisar} etiqueta="Documentos por revisar" destacado />
          <Indicador valor={pagos.pendientes} etiqueta="Pagos pendientes" />
        </div>
      </section>

      <section aria-labelledby="titulo-edicion">
        <h2 id="titulo-edicion" className="subtitulo">
          {edicion.nombre}
        </h2>
        <div className="indicadores">
          <Indicador valor={totales.inscripciones} etiqueta="Inscripciones" enlace="/panel" textoEnlace="Ver todas" />
          <Indicador valor={porEstado.aprobada} etiqueta="Equipos aprobados" enlace="/panel?estado=aprobada" textoEnlace="Ver aprobadas" />
          <Indicador valor={totales.jugadores} etiqueta="Jugadores registrados" />
          <Indicador
            valor={edicion.diasParaCierre}
            etiqueta={edicion.diasParaCierre === 1 ? 'Día para el cierre' : 'Días para el cierre'}
            detalle={`Cierra el ${formatearFecha(edicion.inscripcionesCierran)}`}
          />
          <Indicador
            valor={formatearPrecio(pagos.recaudadoCentavos)}
            etiqueta="Recaudado (simulado)"
            detalle={`${pagos.pagados} ${pagos.pagados === 1 ? 'pago' : 'pagos'} · ${pagos.cortesias} ${pagos.cortesias === 1 ? 'cortesía' : 'cortesías'}`}
          />
        </div>
      </section>

      <section className="ficha__bloque" aria-labelledby="titulo-por-categoria">
        <h2 id="titulo-por-categoria">Por categoría</h2>
        <div className="tabla-contenedor" tabIndex={0} role="region" aria-label="Tabla por categoría (se desplaza a los lados)">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Categoría</th>
                <th scope="col">Inscripciones</th>
                <th scope="col">Borradores</th>
                <th scope="col">Por revisar</th>
                <th scope="col">Aprobadas</th>
                <th scope="col">Jugadores</th>
              </tr>
            </thead>
            <tbody>
              {porCategoria.map((c) => (
                <tr key={c.codigo}>
                  <th scope="row">
                    <Link to={`/panel?categoria=${c.codigo}`}>{c.nombre}</Link>
                  </th>
                  <td>{c.inscripciones}</td>
                  <td>{c.borradores}</td>
                  <td>{c.enRevision}</td>
                  <td>{c.aprobadas}</td>
                  <td>{c.jugadores}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ficha__bloque" aria-labelledby="titulo-por-estado">
        <h2 id="titulo-por-estado">Por estado</h2>
        <ul className="por-estado">
          {Object.keys(ESTADOS).map((estado) => (
            <li key={estado}>
              <EstadoInscripcion estado={estado} />
              <span className="por-estado__total">{porEstado[estado] ?? 0}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Indicador({ valor, etiqueta, detalle, enlace, textoEnlace, destacado = false }) {
  const activo = destacado && Number(valor) > 0
  return (
    <article className={`indicador${activo ? ' indicador--activo' : ''}`}>
      <p className="indicador__valor">{valor}</p>
      <p className="indicador__etiqueta">{etiqueta}</p>
      {detalle && <p className="campo__ayuda">{detalle}</p>}
      {enlace && (
        <Link to={enlace} className="indicador__enlace">
          {textoEnlace}
        </Link>
      )}
    </article>
  )
}
