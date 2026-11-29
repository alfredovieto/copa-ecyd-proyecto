import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

export const ENLACES = [
  { to: '/', texto: 'Inicio', end: true },
  { to: '/sede', texto: 'Sede' },
  { to: '/mi-inscripcion', texto: 'Ya tengo un código' },
]

export default function SiteHeader() {
  const [abierto, setAbierto] = useState(false)
  const cerrar = () => setAbierto(false)

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="brand" onClick={cerrar}>
          Copa&nbsp;<span className="brand__accent">ECYD</span>&nbsp;Mérida
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={abierto}
          aria-controls="navegacion-principal"
          aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setAbierto((v) => !v)}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {abierto ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M2 5h14M2 9h14M2 13h14" />}
          </svg>
        </button>

        <nav
          id="navegacion-principal"
          className={`site-nav${abierto ? ' open' : ''}`}
          aria-label="Principal"
          onKeyDown={(e) => e.key === 'Escape' && cerrar()}
        >
          <ul className="site-nav__list">
            {ENLACES.map(({ to, texto, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className="site-nav__link" onClick={cerrar}>
                  {texto}
                </NavLink>
              </li>
            ))}
            <li className="site-nav__cta">
              <Link to="/inscripcion" className="btn btn-accent" onClick={cerrar}>
                Inscribir equipo
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  )
}
