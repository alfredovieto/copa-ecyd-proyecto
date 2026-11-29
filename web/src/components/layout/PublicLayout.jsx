import { Outlet, ScrollRestoration } from 'react-router-dom'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import AvisoServidor from '../AvisoServidor'

export default function PublicLayout({ children }) {
  return (
    <div className="app-shell">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <SiteHeader />
      <AvisoServidor />
      <main id="contenido" className="app-main" tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
      <SiteFooter />
      {/* Al cambiar de página se vuelve al inicio (y al regresar, a donde estaba) */}
      <ScrollRestoration />
    </div>
  )
}
