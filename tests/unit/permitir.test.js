const { permitir } = require('../../src/middleware/auth')

const ejecutar = (middleware, usuario) => {
  const next = jest.fn()
  middleware({ usuario }, {}, next)
  return next.mock.calls[0][0]
}

describe('middleware permitir(roles)', () => {
  test('deja pasar a un rol autorizado', () => {
    const error = ejecutar(permitir('registro', 'admin_tecnico'), { rol: 'registro' })

    expect(error).toBeUndefined()
  })

  test('un rol no autorizado → 403 SIN_PERMISO', () => {
    const error = ejecutar(permitir('registro', 'admin_tecnico'), { rol: 'coordinacion' })

    expect(error.status).toBe(403)
    expect(error.codigo).toBe('SIN_PERMISO')
  })

  test('sin usuario autenticado → 401', () => {
    const error = ejecutar(permitir('admin_tecnico'), undefined)

    expect(error.status).toBe(401)
  })
})
