import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { iniciarSesion, obtenerUsuarioActual } from '../api/endpoints'
import { alExpirarSesion, cerrarSesionPanel, guardarToken, obtenerToken } from '../api/sesion'

const Contexto = createContext(null)

export const ROLES = {
  admin_tecnico: 'Administración técnica',
  registro: 'Registro',
  coordinacion: 'Coordinación',
  finanzas: 'Finanzas',
}

/**
 * Sesión del panel del comité. Al abrir, si hay un token guardado en la pestaña se valida
 * con GET /auth/yo (la API revisa que el usuario siga activo). Si la API rechaza el token
 * en cualquier momento (401), la sesión se cierra y se vuelve al login.
 * estado: 'verificando' | 'activa' | 'sin-sesion'
 */
export function SesionPanelProvider({ children }) {
  const [sesion, setSesion] = useState(() => ({
    estado: obtenerToken() ? 'verificando' : 'sin-sesion',
    usuario: null,
    aviso: null,
  }))

  useEffect(() => {
    if (sesion.estado !== 'verificando') return
    let vigente = true
    obtenerUsuarioActual()
      .then((usuario) => vigente && setSesion({ estado: 'activa', usuario, aviso: null }))
      .catch(() => {
        if (!vigente) return
        cerrarSesionPanel()
        setSesion({ estado: 'sin-sesion', usuario: null, aviso: 'Tu sesión expiró. Vuelve a iniciar sesión.' })
      })
    return () => {
      vigente = false
    }
  }, [sesion.estado])

  useEffect(
    () =>
      alExpirarSesion(() =>
        setSesion({ estado: 'sin-sesion', usuario: null, aviso: 'Tu sesión expiró. Vuelve a iniciar sesión.' }),
      ),
    [],
  )

  const entrar = useCallback(async (email, password) => {
    const { token, usuario } = await iniciarSesion(email, password)
    guardarToken(token)
    setSesion({ estado: 'activa', usuario, aviso: null })
    return usuario
  }, [])

  const salir = useCallback(() => {
    cerrarSesionPanel()
    setSesion({ estado: 'sin-sesion', usuario: null, aviso: 'Cerraste sesión.' })
  }, [])

  const valor = useMemo(() => ({ ...sesion, entrar, salir }), [sesion, entrar, salir])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useSesionPanel() {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useSesionPanel debe usarse dentro de SesionPanelProvider')
  return valor
}
