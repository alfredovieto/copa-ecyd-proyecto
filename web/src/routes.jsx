import PublicLayout from './components/layout/PublicLayout'
import HomePage from './pages/HomePage'
import SedePage from './pages/SedePage'
import InscripcionNuevaPage from './pages/InscripcionNuevaPage'
import MiInscripcionPage from './pages/MiInscripcionPage'
import NotFoundPage from './pages/NotFoundPage'
import ErrorPage from './pages/ErrorPage'
import PanelRaiz, { PanelProtegido } from './panel/PanelLayout'
import PanelLoginPage from './panel/PanelLoginPage'
import PanelInscripcionesPage from './panel/PanelInscripcionesPage'
import PanelDetallePage from './panel/PanelDetallePage'
import PanelResumenPage from './panel/PanelResumenPage'

// Rutas de la aplicación. Se exportan como arreglo para que las pruebas usen
// exactamente las mismas con un router en memoria.
export const routes = [
  {
    path: '/',
    element: <PublicLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'sede', element: <SedePage /> },
      { path: 'inscripcion', element: <InscripcionNuevaPage /> },
      { path: 'mi-inscripcion', element: <MiInscripcionPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Panel del comité: layout propio, sin el header y footer públicos
    path: '/panel',
    element: <PanelRaiz />,
    errorElement: <ErrorPage />,
    children: [
      { path: 'login', element: <PanelLoginPage /> },
      {
        element: <PanelProtegido />,
        children: [
          { index: true, element: <PanelInscripcionesPage /> },
          { path: 'inscripciones/:id', element: <PanelDetallePage /> },
          { path: 'resumen', element: <PanelResumenPage /> },
        ],
      },
    ],
  },
]
