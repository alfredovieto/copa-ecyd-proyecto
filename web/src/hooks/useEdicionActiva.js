import { useCallback, useEffect, useState } from 'react'
import { obtenerEdicionActiva } from '../api/endpoints'

/**
 * Carga la edición abierta con sus categorías.
 * estado: 'cargando' | 'listo' | 'sin-edicion' (404 de la API) | 'error'
 */
export function useEdicionActiva() {
  const [resultado, setResultado] = useState({ estado: 'cargando', edicion: null, error: null })
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    obtenerEdicionActiva()
      .then((edicion) => vigente && setResultado({ estado: 'listo', edicion, error: null }))
      .catch((error) => {
        if (!vigente) return
        const sinEdicion = error.codigo === 'SIN_EDICION_ABIERTA'
        setResultado({ estado: sinEdicion ? 'sin-edicion' : 'error', edicion: null, error })
      })
    return () => {
      vigente = false
    }
  }, [intento])

  const reintentar = useCallback(() => {
    setResultado({ estado: 'cargando', edicion: null, error: null })
    setIntento((n) => n + 1)
  }, [])

  return { ...resultado, reintentar }
}
