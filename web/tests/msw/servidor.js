import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { edicionAbierta } from './datos'

// API simulada para las pruebas. Las respuestas por defecto cubren lo que todas las páginas
// piden al cargar; cada prueba puede reemplazarlas con server.use(...).
export const API = 'http://localhost:5000/api'

export const respuestasPorDefecto = [
  http.get(`${API}/ediciones/activa`, () => HttpResponse.json({ edicion: edicionAbierta() })),
]

export const server = setupServer(...respuestasPorDefecto)
