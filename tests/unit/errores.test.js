const AppError = require('../../src/utils/AppError')
const { manejarErrores } = require('../../src/middleware/errores')

const respuestaFalsa = () => {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe('middleware de errores', () => {
  test('respeta el status de un AppError (regresión: la base siempre respondía 500)', () => {
    const res = respuestaFalsa()
    manejarErrores(new AppError(422, 'EDAD_FUERA_DE_CATEGORIA', 'Año de nacimiento no permitido'), {}, res, () => {})

    expect(res.status).toHaveBeenCalledWith(422)
    expect(res.json).toHaveBeenCalledWith({
      error: { codigo: 'EDAD_FUERA_DE_CATEGORIA', mensaje: 'Año de nacimiento no permitido' },
    })
  })

  test('incluye detalles cuando el AppError los trae', () => {
    const res = respuestaFalsa()
    manejarErrores(new AppError(422, 'INSCRIPCION_INCOMPLETA', 'Faltan datos', ['jugadores']), {}, res, () => {})

    expect(res.json.mock.calls[0][0].error.detalles).toEqual(['jugadores'])
  })

  test('un error desconocido responde 500 sin exponer el mensaje interno', () => {
    const res = respuestaFalsa()
    manejarErrores(new Error('fallo de conexión con datos sensibles'), {}, res, () => {})

    expect(res.status).toHaveBeenCalledWith(500)
    const { error } = res.json.mock.calls[0][0]
    expect(error.codigo).toBe('ERROR_INTERNO')
    expect(error.mensaje).not.toMatch(/sensibles/)
    expect(error.stack).toBeUndefined()
  })
})
