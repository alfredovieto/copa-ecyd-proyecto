import { describe, expect, it } from 'vitest'
import { act, screen } from '@testing-library/react'
import { renderEnRuta } from './utils'
import { marcarPeticionLenta, terminarPeticionLenta } from '../src/api/estadoServidor'

describe('Aviso "Despertando el servidor"', () => {
  it('aparece mientras hay una petición lenta y desaparece al terminar', () => {
    renderEnRuta('/')
    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument()

    act(() => marcarPeticionLenta())
    expect(screen.getByRole('status')).toHaveTextContent('Despertando el servidor')

    act(() => terminarPeticionLenta())
    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument()
  })

  it('se mantiene mientras quede alguna petición lenta', () => {
    renderEnRuta('/')
    act(() => {
      marcarPeticionLenta()
      marcarPeticionLenta()
    })
    act(() => terminarPeticionLenta())
    expect(screen.getByText(/Despertando el servidor/)).toBeInTheDocument()

    act(() => terminarPeticionLenta())
    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument()
  })
})
