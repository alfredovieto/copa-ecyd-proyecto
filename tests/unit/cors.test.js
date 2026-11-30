const { origenesPermitidos } = require('../../src/config/cors')

describe('origenesPermitidos(CORS_ORIGIN)', () => {
  test('"*" o vacío permite cualquier origen', () => {
    expect(origenesPermitidos('*')).toBe('*')
    expect(origenesPermitidos('')).toBe('*')
    expect(origenesPermitidos()).toBe('*')
  })

  test('una lista separada por comas da un arreglo de orígenes', () => {
    expect(origenesPermitidos('https://copa-ecyd-proyecto.vercel.app,http://localhost:5173')).toEqual([
      'https://copa-ecyd-proyecto.vercel.app',
      'http://localhost:5173',
    ])
  })

  test('ignora espacios, comas sobrantes y la diagonal final', () => {
    expect(origenesPermitidos(' https://copa-ecyd-proyecto.vercel.app/ , http://localhost:5173 ,')).toEqual([
      'https://copa-ecyd-proyecto.vercel.app',
      'http://localhost:5173',
    ])
  })
})
