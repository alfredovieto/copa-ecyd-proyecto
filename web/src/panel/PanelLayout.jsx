import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { SesionPanelProvider, ROLES, useSesionPanel } from './SesionPanel'
import { useEdicionActiva } from '../hooks/useEdicionActiva'
import AvisoServidor from '../components/AvisoServidor'
import { Cargando } from '../components/EstadoCarga'

/** Raíz del panel: comparte la sesión entre el login y las páginas protegidas. */
export default function PanelRaiz() {
  return (
    <SesionPanelProvider>
      <Outlet />
      <ScrollRestoration />
    </SesionPanelProvider>
  )
}

/**
 * Páginas protegidas del panel. Sin sesión, redirige al login recordando a dónde quería ir.
 * La edición en curso siempre está visible: operar en la edición equivocada es el error más caro
 * (design-system §5, regla 1).
 */
export function PanelProtegido() {
  const { estado, usuario, salir } = useSesionPanel()
  const ubicacion = useLocation()
  const { edicion, estado: estadoEdicion } = useEdicionActiva()

  if (estado === 'verificando') {
    return (
      <div className="container panel-cargando">
        <Cargando texto="Verificando tu sesión…" />
      </div>
    )
  }
  if (estado === 'sin-sesion') return <Navigate to="/panel/login" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />

  return (
    <div className="app-shell panel">
      <a href="#contenido-panel" className="skip-link">
        Saltar al contenido
      </a>
      <header className="panel-header">
        <div className="container panel-header__fila">
          <Link to="/panel" className="brand">
            Panel&nbsp;<span className="brand__accent">ECYD</span>
          </Link>
          <p className="panel-header__edicion">
            <span className="panel-header__etiqueta">Edición en curso:</span>{' '}
            <strong>{estadoEdicion === 'listo' ? edicion.nombre : estadoEdicion === 'cargando' ? '…' : 'Sin edición abierta'}</strong>
          </p>
          <div className="panel-header__usuario">
            <span>
              {usuario.nombre} · <span className="panel-header__rol">{ROLES[usuario.rol] ?? usuario.rol}</span>
            </span>
            <button type="button" className="btn btn-ghost btn--chico" onClick={salir}>
              Cerrar sesión
            </button>
          </div>
        </div>
        <nav className="container panel-nav" aria-label="Panel">
          <NavLink to="/panel/resumen" className="panel-nav__enlace">
            Resumen
          </NavLink>
          <NavLink to="/panel" end className="panel-nav__enlace">
            Inscripciones
          </NavLink>
          <Link to="/" className="panel-nav__enlace panel-nav__enlace--secundario">
            Ver sitio público
          </Link>
        </nav>
      </header>
      <AvisoServidor />
      <main id="contenido-panel" className="panel-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  )
}
