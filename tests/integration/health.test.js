const request = require('supertest')
const app = require('../../src/app')

describe('API base', () => {
  test('GET /api/health responde 200 con el estado del servicio y de la base de datos', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ estado: 'ok', servicio: 'copa-ecyd-api', baseDeDatos: 'ok' })
  })

  test('una ruta inexistente responde 404 con el formato estándar de error', async () => {
    const res = await request(app).get('/api/no-existe')

    expect(res.status).toBe(404)
    expect(res.body.error.codigo).toBe('RUTA_NO_ENCONTRADA')
  })

  test('un JSON mal formado responde 400', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"mal": ')

    expect(res.status).toBe(400)
    expect(res.body.error.codigo).toBe('JSON_INVALIDO')
  })

  test('no expone la cabecera x-powered-by', async () => {
    const res = await request(app).get('/api/health')

    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})
