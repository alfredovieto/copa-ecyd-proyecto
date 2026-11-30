const request = require('supertest')

// Carga la app con un CORS_ORIGIN concreto (como en Render), sin afectar al resto de las pruebas.
// Las peticiones no tocan la base: el preflight lo resuelve cors y la ruta inexistente responde 404.
const sitio = 'https://copa-ecyd-proyecto.vercel.app'
const original = process.env.CORS_ORIGIN
let app

beforeAll(() => {
  jest.isolateModules(() => {
    process.env.CORS_ORIGIN = `${sitio}, http://localhost:5173`
    app = require('../../src/app')
  })
})

afterAll(() => {
  if (original === undefined) delete process.env.CORS_ORIGIN
  else process.env.CORS_ORIGIN = original
})

describe('CORS con orígenes restringidos', () => {
  test('responde con el encabezado CORS al sitio permitido', async () => {
    const res = await request(app).get('/api/no-existe').set('Origin', sitio)

    expect(res.headers['access-control-allow-origin']).toBe(sitio)
  })

  test('el preflight del sitio permitido acepta los encabezados que usa el frontend', async () => {
    const res = await request(app)
      .options('/api/inscripciones/acceso')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-codigo-acceso')

    expect(res.status).toBe(204)
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173')
  })

  test('no autoriza un origen que no está en la lista', async () => {
    const res = await request(app).get('/api/no-existe').set('Origin', 'https://sitio-ajeno.example')

    expect(res.headers['access-control-allow-origin']).toBeUndefined()
  })
})
