import { describe, expect, it } from 'vitest'
import {
  calcularRestante,
  formatearFecha,
  formatearPrecio,
  rangoAnios,
  situacionInscripciones,
} from '../../src/utils/formato'

describe('formato', () => {
  it('convierte centavos a pesos', () => {
    expect(formatearPrecio(150000)).toBe('$1,500')
  })

  it('muestra las fechas en la hora de Mérida', () => {
    // 2027-02-01 05:59 UTC todavía es 31 de enero en Mérida (UTC-6)
    expect(formatearFecha('2027-02-01T05:59:59Z')).toBe('31 de enero de 2027')
  })

  it('describe el rango de años de nacimiento', () => {
    expect(rangoAnios(2015, 2016)).toBe('Nacidos de 2015 a 2016')
    expect(rangoAnios(2014, 2014)).toBe('Nacidos en 2014')
  })

  it('calcula días, horas, minutos y segundos restantes', () => {
    const ahora = Date.parse('2027-01-01T00:00:00Z')
    const destino = '2027-01-03T05:04:03Z'
    expect(calcularRestante(destino, ahora)).toEqual({ dias: 2, horas: 5, minutos: 4, segundos: 3, terminado: false })
  })

  it('una fecha pasada deja la cuenta en cero', () => {
    expect(calcularRestante('2020-01-01T00:00:00Z', Date.parse('2027-01-01T00:00:00Z'))).toMatchObject({
      dias: 0,
      segundos: 0,
      terminado: true,
    })
  })

  it('sabe si las inscripciones están por abrir, abiertas o cerradas', () => {
    const edicion = { inscripcionesAbren: '2026-11-01T06:00:00Z', inscripcionesCierran: '2027-02-01T05:59:59Z' }
    expect(situacionInscripciones(edicion, Date.parse('2026-10-15T00:00:00Z'))).toBe('por-abrir')
    expect(situacionInscripciones(edicion, Date.parse('2026-12-01T00:00:00Z'))).toBe('abiertas')
    expect(situacionInscripciones(edicion, Date.parse('2027-02-02T00:00:00Z'))).toBe('cerradas')
    expect(situacionInscripciones(null)).toBe('sin-edicion')
  })
})
