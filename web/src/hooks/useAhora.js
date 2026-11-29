import { useEffect, useState } from 'react'

/** Hora actual que se actualiza cada `cadaMs` (por defecto cada segundo). */
export function useAhora(cadaMs = 1000) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), cadaMs)
    return () => clearInterval(id)
  }, [cadaMs])
  return ahora
}
