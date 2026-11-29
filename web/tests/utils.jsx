import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { routes } from '../src/routes'

/** Renderiza la app completa en una ruta, con las mismas rutas que producción. */
export function renderEnRuta(ruta = '/', rutas = routes) {
  const router = createMemoryRouter(rutas, { initialEntries: [ruta] })
  return { router, ...render(<RouterProvider router={router} />) }
}
