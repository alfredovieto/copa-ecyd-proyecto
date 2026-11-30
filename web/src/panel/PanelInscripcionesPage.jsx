import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { listarInscripciones } from '../api/endpoints'
import { useEdicionActiva } from '../hooks/useEdicionActiva'
import { formatearFecha } from '../utils/formato'
import EstadoInscripcion, { ESTADOS } from '../components/EstadoInscripcion'
import Insignia from '../components/Insignia'
import { ESTADOS_PAGO } from '../components/inscripcion/EstadoActual'
import { Cargando, ErrorCarga } from '../components/EstadoCarga'

/**
 * Lista de inscripciones del panel (design-system §5): filtros por estado y categoría
 * (en la URL, para compartir o recargar), búsqueda por equipo, y estados vacío/cargando/error.
 * El estado administrativo y el de pago van en columnas distintas (BR-PAY-03).
 */
export default function PanelInscripcionesPage() {
  const [params, setParams] = useSearchParams()
  const estado = params.get('estado') ?? ''
  const categoria = params.get('categoria') ?? ''
  const [busqueda, setBusqueda] = useState('')
  const [resultado, setResultado] = useState({ estado: 'cargando', inscripciones: [], error: null })
  const [intento, setIntento] = useState(0)
  const { edicion } = useEdicionActiva()

  useEffect(() => {
    let vigente = true
    listarInscripciones({ estado, categoria })
      .then(({ inscripciones }) => vigente && setResultado({ estado: 'listo', inscripciones, error: null }))
      .catch((error) => vigente && setResultado({ estado: 'error', inscripciones: [], error }))
    return () => {
      vigente = false
    }
  }, [estado, categoria, intento])

  const reintentar = useCallback(() => {
    setResultado((r) => ({ ...r, estado: 'cargando' }))
    setIntento((n) => n + 1)
  }, [])

  function filtrar(clave, valor) {
    setResultado((r) => ({ ...r, estado: 'cargando' }))
    setParams(
      (actuales) => {
        const nuevos = new URLSearchParams(actuales)
        if (valor) nuevos.set(clave, valor)
        else nuevos.delete(clave)
        return nuevos
      },
      { replace: true },
    )
  }

  function limpiar() {
    setBusqueda('')
    if (estado || categoria) {
      setResultado((r) => ({ ...r, estado: 'cargando' }))
      setParams({}, { replace: true })
    }
  }

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLocaleLowerCase('es')
    if (!texto) return resultado.inscripciones
    return resultado.inscripciones.filter((i) =>
      `${i.equipo} ${i.institucion} ${i.ciudad}`.toLocaleLowerCase('es').includes(texto),
    )
  }, [resultado.inscripciones, busqueda])

  const hayFiltros = Boolean(estado || categoria || busqueda.trim())

  return (
    <section className="container panel-seccion" aria-labelledby="titulo-lista">
      <div className="panel-seccion__encabezado">
        <h1 id="titulo-lista">Inscripciones</h1>
        {resultado.estado === 'listo' && (
          <p className="contador" role="status">
            {visibles.length} {visibles.length === 1 ? 'inscripción' : 'inscripciones'}
          </p>
        )}
      </div>

      <form className="filtros" role="search" aria-label="Filtrar inscripciones" onSubmit={(e) => e.preventDefault()}>
        <label className="filtro">
          <span>Buscar equipo</span>
          <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, institución o ciudad" />
        </label>
        <label className="filtro">
          <span>Estado</span>
          <select value={estado} onChange={(e) => filtrar('estado', e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS).map(([valor, { texto }]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </label>
        <label className="filtro">
          <span>Categoría</span>
          <select value={categoria} onChange={(e) => filtrar('categoria', e.target.value)}>
            <option value="">Todas</option>
            {edicion?.categorias.map((c) => (
              <option key={c.id} value={c.codigo}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        {hayFiltros && (
          <button type="button" className="btn btn-ghost btn--chico" onClick={limpiar}>
            Limpiar filtros
          </button>
        )}
      </form>

      {resultado.estado === 'cargando' && <Cargando texto="Cargando inscripciones…" />}
      {resultado.estado === 'error' && <ErrorCarga mensaje={resultado.error.message} onReintentar={reintentar} />}
      {resultado.estado === 'listo' && visibles.length === 0 && (
        <div className="aviso aviso--info" role="status">
          <p>{hayFiltros ? 'No hay inscripciones con estos filtros.' : 'Todavía no hay inscripciones en esta edición.'}</p>
        </div>
      )}
      {resultado.estado === 'listo' && visibles.length > 0 && (
        <div className="tabla-contenedor" tabIndex={0} role="region" aria-label="Tabla de inscripciones (se desplaza a los lados)">
          <p className="tabla__pista" aria-hidden="true">
            Desliza la tabla para ver estado y pago →
          </p>
          <table className="tabla">
            <caption className="sr-only">Inscripciones de la edición, con su estado y su pago</caption>
            <thead>
              <tr>
                <th scope="col">Equipo</th>
                <th scope="col">Categoría</th>
                <th scope="col">Jugadores</th>
                <th scope="col">Estado</th>
                <th scope="col">Pago</th>
                <th scope="col">Enviada</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((i) => {
                const pago = i.pago ? ESTADOS_PAGO[i.pago] : null
                return (
                  <tr key={i.id}>
                    <th scope="row">
                      <Link to={`/panel/inscripciones/${i.id}`}>{i.equipo}</Link>
                      <span className="tabla__secundario">
                        {i.institucion} · {i.ciudad}
                      </span>
                    </th>
                    <td>{i.categoria}</td>
                    <td>{i.jugadores}</td>
                    <td>
                      <EstadoInscripcion estado={i.estado} />
                    </td>
                    <td>{pago ? <Insignia texto={pago.texto} tono={pago.tono} /> : <span className="tabla__secundario">Sin pago</span>}</td>
                    <td>{i.enviadaEn ? formatearFecha(i.enviadaEn, { dateStyle: 'medium' }) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
