const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../../src/app')
const env = require('../../src/config/env')
const db = require('../../src/config/db')
const { PASSWORD_PRUEBA, limpiar, crearUsuario } = require('../helpers/datos')

let registro

beforeAll(async () => {
  await limpiar()
  registro = await crearUsuario({ rol: 'registro' })
  await crearUsuario({ rol: 'finanzas', activo: false })
})

const login = (email, password) => request(app).post('/api/auth/login').send({ email, password })

describe('POST /api/auth/login', () => {
  test('con credenciales válidas devuelve un JWT y los datos públicos del usuario', async () => {
    const res = await login('registro@prueba.local', PASSWORD_PRUEBA)

    expect(res.status).toBe(200)
    expect(res.body.tipo).toBe('Bearer')
    expect(res.body.usuario).toEqual({
      id: registro.id,
      nombre: registro.nombre,
      email: 'registro@prueba.local',
      rol: 'registro',
    })
    const carga = jwt.verify(res.body.token, env.JWT_SECRET)
    expect(carga.sub).toBe(registro.id)
    expect(carga.rol).toBe('registro')
  })

  test('nunca devuelve el hash de la contraseña', async () => {
    const res = await login('registro@prueba.local', PASSWORD_PRUEBA)

    expect(JSON.stringify(res.body)).not.toMatch(/password|hash|\$2[aby]\$/i)
  })

  test('acepta el correo con mayúsculas y espacios', async () => {
    const res = await login('  REGISTRO@prueba.local ', PASSWORD_PRUEBA)

    expect(res.status).toBe(200)
  })

  test('contraseña incorrecta → 401 CREDENCIALES_INVALIDAS', async () => {
    const res = await login('registro@prueba.local', 'otra-cosa')

    expect(res.status).toBe(401)
    expect(res.body.error.codigo).toBe('CREDENCIALES_INVALIDAS')
  })

  test('correo inexistente → mismo 401 y mismo mensaje (no revela qué correos existen)', async () => {
    const malPassword = await login('registro@prueba.local', 'otra-cosa')
    const noExiste = await login('nadie@prueba.local', 'otra-cosa')

    expect(noExiste.status).toBe(401)
    expect(noExiste.body).toEqual(malPassword.body)
  })

  test('usuario desactivado → 401', async () => {
    const res = await login('finanzas@prueba.local', PASSWORD_PRUEBA)

    expect(res.status).toBe(401)
  })

  test('cuerpo inválido → 400 VALIDACION con el detalle de los campos', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'no-es-correo' })

    expect(res.status).toBe(400)
    expect(res.body.error.codigo).toBe('VALIDACION')
    expect(res.body.error.detalles.map((d) => d.campo).sort()).toEqual(['email', 'password'])
  })

  test('registra el inicio de sesión en la auditoría', async () => {
    const evento = await db.consultarUno(
      `SELECT accion, actor_tipo FROM eventos_auditoria WHERE actor_usuario_id = $1 ORDER BY creado_en DESC LIMIT 1`,
      [registro.id],
    )
    expect(evento).toEqual({ accion: 'inicio_sesion', actorTipo: 'usuario' })
  })
})

describe('GET /api/auth/yo', () => {
  test('sin token → 401 TOKEN_REQUERIDO', async () => {
    const res = await request(app).get('/api/auth/yo')

    expect(res.status).toBe(401)
    expect(res.body.error.codigo).toBe('TOKEN_REQUERIDO')
  })

  test('token alterado → 401 TOKEN_INVALIDO', async () => {
    const { body } = await login('registro@prueba.local', PASSWORD_PRUEBA)
    const res = await request(app)
      .get('/api/auth/yo')
      .set('Authorization', `Bearer ${body.token}x`)

    expect(res.status).toBe(401)
    expect(res.body.error.codigo).toBe('TOKEN_INVALIDO')
  })

  test('token expirado → 401 TOKEN_EXPIRADO', async () => {
    const vencido = jwt.sign({ rol: 'registro' }, env.JWT_SECRET, { subject: registro.id, expiresIn: -10 })
    const res = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${vencido}`)

    expect(res.status).toBe(401)
    expect(res.body.error.codigo).toBe('TOKEN_EXPIRADO')
  })

  test('token firmado con otro secreto → 401', async () => {
    const falso = jwt.sign({ rol: 'admin_tecnico' }, 'un-secreto-que-no-es-el-del-servidor-xxxx', {
      subject: registro.id,
    })
    const res = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${falso}`)

    expect(res.status).toBe(401)
  })

  test('con token válido devuelve el usuario actual', async () => {
    const { body } = await login('registro@prueba.local', PASSWORD_PRUEBA)
    const res = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${body.token}`)

    expect(res.status).toBe(200)
    expect(res.body.usuario).toMatchObject({ id: registro.id, rol: 'registro' })
  })

  test('si el usuario se desactiva, su token deja de servir de inmediato', async () => {
    const temporal = await crearUsuario({ rol: 'coordinacion' })
    const { body } = await login(temporal.email, PASSWORD_PRUEBA)
    await db.consultar('UPDATE usuarios SET activo = false WHERE id = $1', [temporal.id])

    const res = await request(app).get('/api/auth/yo').set('Authorization', `Bearer ${body.token}`)

    expect(res.status).toBe(401)
  })
})
