import { formatearPrecio, nombreRama, rangoAnios } from '../utils/formato'

export default function TarjetaCategoria({ categoria }) {
  const { nombre, rama, anioNacimientoDesde, anioNacimientoHasta, minJugadores, maxJugadores, precioCentavos, moneda } =
    categoria

  return (
    <article className="categoria">
      <header className="categoria__encabezado">
        <h3>{nombre}</h3>
        <span className="etiqueta">{nombreRama(rama)}</span>
      </header>
      <dl className="categoria__datos">
        <div>
          <dt>Jugadores</dt>
          <dd>{rangoAnios(anioNacimientoDesde, anioNacimientoHasta)}</dd>
        </div>
        <div>
          <dt>Por equipo</dt>
          <dd>
            De {minJugadores} a {maxJugadores} jugadores
          </dd>
        </div>
        <div>
          <dt>Inscripción</dt>
          <dd className="categoria__precio">{formatearPrecio(precioCentavos, moneda)}</dd>
        </div>
      </dl>
    </article>
  )
}
