const request = require('supertest')
const app = require('../../src/app')
const { limpiar, crearEdicion, crearCategoria, cuerpoInscripcion } = require('../helpers/datos')

let codigo
let id
let categoria

beforeEach(async () => {
  await limpiar()
  const edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id)
  const res = await request(app).post('/api/inscripciones').send(cuerpoInscripcion(categoria.id))
  codigo = res.body.codigoAcceso
  id = res.body.inscripcion.id
})

const acceder = (cuerpo) => request(app).post('/api/inscripciones/acceso').send(cuerpo)

describe('POST /api/inscripciones/acceso', () => {
  test('con el código correcto devuelve solo el id y el estado de su inscripción', async () => {
    const res = await acceder({ codigo })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ inscripcion: { id, estado: 'borrador' } })
  })

  test('acepta el código pegado con espacios alrededor', async () => {
    const res = await acceder({ codigo: `  ${codigo}\n` })

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.id).toBe(id)
  })

  test('el id devuelto sirve para consultar la inscripción con el mismo código', async () => {
    const { body } = await acceder({ codigo })
    const res = await request(app).get(`/api/inscripciones/${body.inscripcion.id}`).set('X-Codigo-Acceso', codigo)

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.equipo.nombre).toBe('Leones Prueba')
  })

  test('un código que no existe → 403 CODIGO_INVALIDO', async () => {
    const res = await acceder({ codigo: 'codigo-inventado-que-no-existe-en-la-base-xx' })

    expect(res.status).toBe(403)
    expect(res.body.error).toEqual({ codigo: 'CODIGO_INVALIDO', mensaje: 'El código de acceso no es válido' })
  })

  test('BR-ACC-05: el código de una inscripción no revela otra', async () => {
    const otra = await request(app)
      .post('/api/inscripciones')
      .send(cuerpoInscripcion(categoria.id, { equipo: { nombre: 'Tigres Prueba' } }))
    expect(otra.status).toBe(201)

    const mia = await acceder({ codigo })
    const suya = await acceder({ codigo: otra.body.codigoAcceso })
    expect(mia.body.inscripcion.id).toBe(id)
    expect(suya.body.inscripcion.id).toBe(otra.body.inscripcion.id)
    expect(mia.body.inscripcion.id).not.toBe(suya.body.inscripcion.id)
  })

  test('sin código → 400 VALIDACION con el mensaje en el campo', async () => {
    const res = await acceder({ codigo: '   ' })

    expect(res.status).toBe(400)
    expect(res.body.error.detalles).toEqual([{ campo: 'codigo', mensaje: 'Escribe tu código de acceso' }])
  })
})
