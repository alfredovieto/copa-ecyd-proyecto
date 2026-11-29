import { describe, expect, it } from 'vitest'
import {
  cerrarSesionPanel,
  guardarInscripcionActual,
  guardarToken,
  obtenerInscripcionActual,
  obtenerToken,
  olvidarInscripcionActual,
} from '../../src/api/sesion'

describe('sesión del panel', () => {
  it('guarda el JWT solo en la pestaña (sessionStorage) y lo borra al cerrar sesión', () => {
    guardarToken('jwt-1')
    expect(window.sessionStorage.getItem('copa.panel.token')).toBe('jwt-1')
    expect(window.localStorage.getItem('copa.panel.token')).toBeNull()

    cerrarSesionPanel()
    expect(obtenerToken()).toBeNull()
  })
})

describe('sesión del responsable', () => {
  it('guarda y recupera el id y el código, y los olvida', () => {
    guardarInscripcionActual({ id: 'a', codigo: 'b' })
    expect(obtenerInscripcionActual()).toEqual({ id: 'a', codigo: 'b' })
    olvidarInscripcionActual()
    expect(obtenerInscripcionActual()).toBeNull()
  })

  it('ignora un valor dañado en el almacenamiento', () => {
    window.sessionStorage.setItem('copa.inscripcion', '{no es json')
    expect(obtenerInscripcionActual()).toBeNull()
  })
})
