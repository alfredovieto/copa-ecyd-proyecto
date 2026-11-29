import { Link } from 'react-router-dom'

export default function SiteFooter() {
  const anio = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__grid">
          <div>
            <p className="site-footer__brand">Copa ECYD Mérida</p>
            <p>Torneo deportivo del ECYD en Mérida, Yucatán. Inscribe a tu equipo, sus jugadores y documentos desde el celular.</p>
          </div>
          <div>
            <h2>Sitio</h2>
            <ul>
              <li><Link to="/">Inicio</Link></li>
              <li><Link to="/sede">Sede</Link></li>
              <li><Link to="/inscripcion">Inscribir equipo</Link></li>
              <li><Link to="/mi-inscripcion">Ya tengo un código</Link></li>
            </ul>
          </div>
          <div>
            <h2>Comité</h2>
            <ul>
              <li><Link to="/panel">Panel de revisión</Link></li>
              <li><a href="mailto:contacto@copaecydmerida.org">contacto@copaecydmerida.org</a></li>
            </ul>
          </div>
        </div>
        <p className="site-footer__bottom">© {anio} Copa ECYD Mérida — Regnum Christi</p>
      </div>
    </footer>
  )
}
