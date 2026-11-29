import PublicLayout from './components/layout/PublicLayout'
import HomePage from './pages/HomePage'
import SedePage from './pages/SedePage'
import InscripcionNuevaPage from './pages/InscripcionNuevaPage'
import MiInscripcionPage from './pages/MiInscripcionPage'
import EnConstruccionPage from './pages/EnConstruccionPage'
import NotFoundPage from './pages/NotFoundPage'
import ErrorPage from './pages/ErrorPage'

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
      { path: 'panel', element: <EnConstruccionPage titulo="Panel de revisión" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
