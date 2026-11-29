import { INFO_PRACTICA, SEDE } from '../contenido/sitio'

export default function SedePage() {
  return (
    <>
      <section className="hero hero--pagina" aria-labelledby="titulo-sede">
        <div className="container">
          <span className="eyebrow">Sede oficial</span>
          <h1 id="titulo-sede" className="hero__titulo">
            {SEDE.nombre} · {SEDE.ciudad}
          </h1>
          <p className="lead">
            La copa se concentra en una sola sede para que cada equipo viva el torneo completo. Aquí están las indicaciones
            para llegar.
          </p>
        </div>
      </section>

      <section className="seccion container" aria-label="Datos de la sede">
        <div className="sede">
          <div className="sede__tarjeta">
            <h2>Dirección</h2>
            <dl className="sede__datos">
              <div>
                <dt>Dirección</dt>
                <dd>{SEDE.direccion}</dd>
              </div>
              <div>
                <dt>Acceso</dt>
                <dd>{SEDE.acceso}</dd>
              </div>
            </dl>
          </div>
          <div className="sede__tarjeta sede__tarjeta--marca">
            <h2>Cómo llegar</h2>
            <p>{SEDE.indicaciones}</p>
            <a
              className="btn btn-accent"
              href={SEDE.mapa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir en Google Maps (se abre en una pestaña nueva)"
            >
              Abrir en Google Maps
            </a>
          </div>
        </div>
      </section>

      <section className="seccion seccion--suave" aria-labelledby="titulo-practico">
        <div className="container">
          <div className="encabezado-seccion">
            <div>
              <span className="eyebrow">Práctico</span>
              <h2 id="titulo-practico">Lo que necesitas saber</h2>
            </div>
          </div>
          <div className="pilares">
            {INFO_PRACTICA.map((p) => (
              <article className="pilar" key={p.titulo}>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
