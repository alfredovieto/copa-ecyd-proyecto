import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEnRuta } from './utils'

describe('Layout público', () => {
  it('muestra la navegación principal con sus enlaces y el botón de inscripción', () => {
    renderEnRuta('/')
    const nav = screen.getByRole('navigation', { name: 'Principal' })

    expect(within(nav).getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/')
    expect(within(nav).getByRole('link', { name: 'Sede' })).toHaveAttribute('href', '/sede')
    expect(within(nav).getByRole('link', { name: 'Ya tengo un código' })).toHaveAttribute('href', '/mi-inscripcion')
    expect(within(nav).getByRole('link', { name: 'Inscribir equipo' })).toHaveAttribute('href', '/inscripcion')
  })

  it('marca como activo el enlace de la página actual', () => {
    renderEnRuta('/sede')
    const nav = screen.getByRole('navigation', { name: 'Principal' })

    expect(within(nav).getByRole('link', { name: 'Sede' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
  })

  it('tiene un enlace para saltar al contenido principal', () => {
    renderEnRuta('/')
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', '#contenido')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido')
  })

  it('abre y cierra el menú móvil, y lo cierra al navegar', async () => {
    const usuario = userEvent.setup()
    const { router } = renderEnRuta('/')
    const boton = screen.getByRole('button', { name: 'Abrir menú' })

    expect(boton).toHaveAttribute('aria-expanded', 'false')
    await usuario.click(boton)
    expect(screen.getByRole('button', { name: 'Cerrar menú' })).toHaveAttribute('aria-expanded', 'true')

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    await usuario.click(within(nav).getByRole('link', { name: 'Sede' }))

    expect(router.state.location.pathname).toBe('/sede')
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('cierra el menú móvil con la tecla Escape', async () => {
    const usuario = userEvent.setup()
    renderEnRuta('/')

    await usuario.click(screen.getByRole('button', { name: 'Abrir menú' }))
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    within(nav).getByRole('link', { name: 'Inicio' }).focus()
    await usuario.keyboard('{Escape}')

    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('muestra el footer con el año actual y el acceso al panel', () => {
    renderEnRuta('/')
    const footer = screen.getByRole('contentinfo')

    expect(within(footer).getByText(new RegExp(`© ${new Date().getFullYear()}`))).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: 'Panel de revisión' })).toHaveAttribute('href', '/panel')
  })
})
