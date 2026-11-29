import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEnRuta } from './utils'
import { routes } from '../src/routes'

describe('Páginas de estado', () => {
  it('una ruta que no existe muestra el 404 dentro del layout', () => {
    renderEnRuta('/esta-ruta-no-existe')

    expect(screen.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
  })

  it('desde el 404 se puede volver al inicio', async () => {
    const usuario = userEvent.setup()
    const { router } = renderEnRuta('/no-existe')

    await usuario.click(screen.getByRole('link', { name: 'Volver al inicio' }))

    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Copa ECYD Mérida 2027' })).toBeInTheDocument()
  })

  it('si una página falla, muestra la página de error sin exponer el detalle', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Rompe = () => {
      throw new Error('detalle interno con datos sensibles')
    }
    const rutas = [{ ...routes[0], children: [{ index: true, element: <Rompe /> }] }]

    renderEnRuta('/', rutas)

    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos mostrar esta página')
    expect(screen.queryByText(/datos sensibles/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('las secciones pendientes muestran que están en construcción', () => {
    renderEnRuta('/panel')
    expect(screen.getByRole('heading', { level: 1, name: 'Panel de revisión' })).toBeInTheDocument()
    expect(screen.getByText('Esta sección está en construcción.')).toBeInTheDocument()
  })
})
