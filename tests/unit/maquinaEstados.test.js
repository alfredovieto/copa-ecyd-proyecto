const { verificarTransicionPanel, accionesDisponibles, buscarTransicion } = require('../../src/utils/maquinaEstados')

const codigoDe = (datos) => {
  try {
    verificarTransicionPanel(datos)
    return null
  } catch (error) {
    return error.codigo
  }
}

describe('máquina de estados de la inscripción (PROYECTO.md §5)', () => {
  test('Registro puede tomar una inscripción enviada', () => {
    expect(codigoDe({ de: 'enviada', a: 'en_revision', rol: 'registro' })).toBeNull()
  })

  test('una transición que no está en la tabla no existe → TRANSICION_INVALIDA', () => {
    expect(codigoDe({ de: 'enviada', a: 'aprobada', rol: 'registro' })).toBe('TRANSICION_INVALIDA')
    expect(codigoDe({ de: 'borrador', a: 'en_revision', rol: 'admin_tecnico' })).toBe('TRANSICION_INVALIDA')
    expect(codigoDe({ de: 'cancelada', a: 'en_revision', rol: 'admin_tecnico' })).toBe('TRANSICION_INVALIDA')
  })

  test('rechazar, pedir cambios y cancelar exigen motivo', () => {
    expect(codigoDe({ de: 'en_revision', a: 'rechazada', rol: 'registro' })).toBe('MOTIVO_REQUERIDO')
    expect(codigoDe({ de: 'en_revision', a: 'rechazada', rol: 'registro', motivo: '   ' })).toBe('MOTIVO_REQUERIDO')
    expect(codigoDe({ de: 'en_revision', a: 'rechazada', rol: 'registro', motivo: 'Documentos falsos' })).toBeNull()
  })

  test('solo admin_tecnico cancela una aprobada o reabre una rechazada', () => {
    expect(codigoDe({ de: 'aprobada', a: 'cancelada', rol: 'registro', motivo: 'x' })).toBe('SIN_PERMISO')
    expect(codigoDe({ de: 'aprobada', a: 'cancelada', rol: 'admin_tecnico', motivo: 'x' })).toBeNull()
    expect(codigoDe({ de: 'rechazada', a: 'en_revision', rol: 'registro', motivo: 'x' })).toBe('SIN_PERMISO')
  })

  test('el envío es del responsable, no del panel', () => {
    expect(buscarTransicion('borrador', 'enviada', 'responsable')).toBeDefined()
    expect(codigoDe({ de: 'borrador', a: 'enviada', rol: 'admin_tecnico' })).toBe('TRANSICION_INVALIDA')
  })

  test('accionesDisponibles lista lo que cada rol puede hacer desde un estado', () => {
    expect(accionesDisponibles('en_revision', 'registro').map((t) => t.a).sort()).toEqual([
      'aprobada', 'cambios_solicitados', 'rechazada',
    ])
    expect(accionesDisponibles('en_revision', 'coordinacion')).toEqual([])
  })
})
