import { setupServer } from 'msw/node'

// API simulada para las pruebas: cada prueba declara sus respuestas con server.use(...).
export const API = 'http://localhost:5000/api'
export const server = setupServer()
