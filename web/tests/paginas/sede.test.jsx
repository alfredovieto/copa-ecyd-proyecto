import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderEnRuta } from '../utils'

describe('Sede', () => {
  it('muestra la sede, su dirección y el enlace al mapa en una pestaña nueva', () => {
    renderEnRuta('/sede')

    expect(screen.getByRole('heading', { level: 1, name: /Super Akí/ })).toBeInTheDocument()
    expect(screen.getByText(/Av. Itzaes con Calle 59/)).toBeInTheDocument()

    const mapa = screen.getByRole('link', { name: /Abrir en Google Maps/ })
    expect(mapa).toHaveAttribute('target', '_blank')
    expect(mapa).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('no muestra calendario de partidos (fuera de alcance)', () => {
    renderEnRuta('/sede')
    expect(screen.queryByText(/Calendario de partidos/i)).not.toBeInTheDocument()
  })
})

describe('Sede: accesibilidad del enlace al mapa', () => {
  it('avisa a lectores de pantalla que se abre en otra pestaña', () => {
    renderEnRuta('/sede')
    expect(screen.getByRole('link', { name: 'Abrir en Google Maps (se abre en una pestaña nueva)' })).toBeInTheDocument()
  })
})
