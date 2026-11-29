const { verificarElegibilidad } = require('../../src/utils/elegibilidad')

const categoria = { nombre: 'Sub-12', anioNacimientoDesde: 2015, anioNacimientoHasta: 2016 }

const codigoDe = (fn) => {
  try {
    fn()
    return null
  } catch (error) {
    return error.codigo
  }
}

describe('verificarElegibilidad', () => {
  test('acepta un jugador dentro del rango y con CURP coherente', () => {
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2015-07-20', curp: 'PRUE150720HYNXXA00' }, categoria))).toBeNull()
  })

  test('acepta los dos extremos del rango', () => {
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2015-01-01', curp: 'PRUE150101HYNXXA00' }, categoria))).toBeNull()
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2016-12-31', curp: 'PRUE161231HYNXXA00' }, categoria))).toBeNull()
  })

  test('BR-PLAYER-02 rechaza a un jugador mayor que la categoría', () => {
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2014-12-31', curp: 'PRUE141231HYNXXA00' }, categoria))).toBe(
      'EDAD_FUERA_DE_CATEGORIA',
    )
  })

  test('BR-PLAYER-02 rechaza a un jugador menor que la categoría', () => {
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2017-01-01', curp: 'PRUE170101HYNXXA00' }, categoria))).toBe(
      'EDAD_FUERA_DE_CATEGORIA',
    )
  })

  test('BR-PLAYER-10 rechaza una CURP cuya fecha no coincide', () => {
    expect(codigoDe(() => verificarElegibilidad({ fechaNacimiento: '2015-07-20', curp: 'PRUE150721HYNXXA00' }, categoria))).toBe(
      'CURP_NO_COINCIDE',
    )
  })
})
