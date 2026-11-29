import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './msw/servidor'
import { reiniciarEstadoServidor } from '../src/api/estadoServidor'

// Cualquier petición sin respuesta declarada hace fallar la prueba: nada sale a la red real.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  reiniciarEstadoServidor()
  if (typeof window !== 'undefined') window.sessionStorage.clear()
})
afterAll(() => server.close())
