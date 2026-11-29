const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const { hashCodigoAcceso } = require('../../src/utils/codigoAcceso')
const { limpiar, crearEdicion, crearCategoria, cuerpoInscripcion } = require('../helpers/datos')

let edicion
let categoria

beforeEach(async () => {
  await limpiar()
  edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id)
})

const crear = (cuerpo) => request(app).post('/api/inscripciones').send(cuerpo)

describe('GET /api/ediciones/activa', () => {
  test('devuelve la edición abierta con sus categorías activas', async () => {
    await crearCategoria(edicion.id, { codigo: 'OCULTA', nombre: 'Inactiva', activa: false })
    const res = await request(app).get('/api/ediciones/activa')

    expect(res.status).toBe(200)
    expect(res.body.edicion.anio).toBe(2027)
    expect(res.body.edicion.categorias).toHaveLength(1)
    expect(res.body.edicion.categorias[0]).toMatchObject({ codigo: 'SUB12', minJugadores: 2, maxJugadores: 4 })
  })

  test('sin edición abierta → 404 SIN_EDICION_ABIERTA', async () => {
    await db.consultar(`UPDATE ediciones SET estado = 'cerrada'`)
    const res = await request(app).get('/api/ediciones/activa')

    expect(res.status).toBe(404)
    expect(res.body.error.codigo).toBe('SIN_EDICION_ABIERTA')
  })
})

describe('POST /api/inscripciones', () => {
  test('crea equipo, responsable/DT e inscripción en borrador y devuelve el código una sola vez', async () => {
    const res = await crear(cuerpoInscripcion(categoria.id))

    expect(res.status).toBe(201)
    expect(res.body.codigoAcceso).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(res.body.inscripcion).toMatchObject({
      estado: 'borrador',
      equipo: { nombre: 'Leones Prueba', institucion: 'Colegio Prueba', ciudad: 'Mérida' },
      categoria: { codigo: 'SUB12' },
      responsable: { nombreCompleto: 'Ana Responsable', email: 'ana@prueba.local', telefono: '9991234567' },
      dt: { email: 'ana@prueba.local', esResponsable: true },
      jugadores: [],
      pago: null,
    })
  })

  test('BR-ACC-02 guarda solo el hash del código, nunca el código en claro', async () => {
    const res = await crear(cuerpoInscripcion(categoria.id))
    const fila = await db.consultarUno('SELECT codigo_acceso_hash FROM inscripciones WHERE id = $1', [
      res.body.inscripcion.id,
    ])

    expect(fila.codigoAccesoHash).toBe(hashCodigoAcceso(res.body.codigoAcceso))
    expect(fila.codigoAccesoHash).not.toBe(res.body.codigoAcceso)
    expect(JSON.stringify(res.body.inscripcion)).not.toMatch(/hash/i)
  })

  test('BR-TEAM-02 si no se envía DT, el responsable es también el DT (dos papeles, un adulto)', async () => {
    const res = await crear(cuerpoInscripcion(categoria.id))
    const miembros = await db.consultar(
      'SELECT rol, adulto_id FROM miembros_equipo WHERE equipo_id = $1 ORDER BY rol',
      [res.body.inscripcion.equipo.id],
    )

    expect(miembros.map((m) => m.rol).sort()).toEqual(['dt', 'responsable'])
    expect(new Set(miembros.map((m) => m.adultoId)).size).toBe(1)
  })

  test('con DT distinto registra dos adultos', async () => {
    const res = await crear(
      cuerpoInscripcion(categoria.id, {
        dt: { nombreCompleto: 'Beto DT', email: 'beto@prueba.local', telefono: '9997654321' },
      }),
    )

    expect(res.status).toBe(201)
    expect(res.body.inscripcion.dt).toMatchObject({ nombreCompleto: 'Beto DT', esResponsable: false })
  })

  test('BR-TEAM-06 el mismo responsable puede inscribir varios equipos (se reutiliza el adulto)', async () => {
    await crear(cuerpoInscripcion(categoria.id))
    const segundo = await crear(cuerpoInscripcion(categoria.id, { equipo: { nombre: 'Pumas Prueba' } }))
    const adultos = await db.consultarUno('SELECT count(*)::int AS n FROM adultos')

    expect(segundo.status).toBe(201)
    expect(adultos.n).toBe(1)
  })

  test('BR-TEAM-03 nombre repetido en la categoría (aunque cambien acentos o mayúsculas) → 409', async () => {
    await crear(cuerpoInscripcion(categoria.id, { equipo: { nombre: 'León Dorado' } }))
    const res = await crear(cuerpoInscripcion(categoria.id, { equipo: { nombre: '  LEON   dorado' } }))

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('EQUIPO_DUPLICADO')
  })

  test('si algo falla, no queda nada a medias (transacción)', async () => {
    await crear(cuerpoInscripcion(categoria.id))
    await crear(cuerpoInscripcion(categoria.id))
    const conteo = await db.consultarUno(
      `SELECT (SELECT count(*) FROM equipos)::int AS equipos, (SELECT count(*) FROM inscripciones)::int AS inscripciones`,
    )

    expect(conteo).toEqual({ equipos: 1, inscripciones: 1 })
  })

  test('categoría inexistente o inactiva → 422 CATEGORIA_INVALIDA', async () => {
    const inactiva = await crearCategoria(edicion.id, { codigo: 'X', activa: false })
    const res = await crear(cuerpoInscripcion(inactiva.id))

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('CATEGORIA_INVALIDA')
  })

  test('BR-CLOSE-01 con el periodo cerrado → 409 INSCRIPCIONES_CERRADAS', async () => {
    await db.consultar(
      `UPDATE ediciones SET inscripciones_abren = now() - interval '10 days', inscripciones_cierran = now() - interval '1 day'`,
    )
    const res = await crear(cuerpoInscripcion(categoria.id))

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCIONES_CERRADAS')
  })

  test('BR-TEAM-08 datos incompletos o inválidos → 400 con el detalle de cada campo', async () => {
    const res = await crear({
      equipo: { nombre: '', ciudad: 'Mérida', categoriaId: 'no-es-uuid' },
      responsable: { nombreCompleto: 'Ana', email: 'correo-malo', telefono: '123' },
    })

    expect(res.status).toBe(400)
    const campos = res.body.error.detalles.map((d) => d.campo)
    expect(campos).toEqual(
      expect.arrayContaining([
        'equipo.nombre', 'equipo.institucion', 'equipo.categoriaId', 'responsable.email', 'responsable.telefono',
      ]),
    )
  })

  test('registra la creación en la auditoría', async () => {
    const res = await crear(cuerpoInscripcion(categoria.id))
    const evento = await db.consultarUno(
      `SELECT actor_tipo, accion, estado_nuevo FROM eventos_auditoria WHERE entidad_id = $1`,
      [res.body.inscripcion.id],
    )

    expect(evento).toEqual({ actorTipo: 'responsable', accion: 'crear_inscripcion', estadoNuevo: 'borrador' })
  })
})

describe('GET /api/inscripciones/:id (con código de acceso)', () => {
  let id
  let codigo

  beforeEach(async () => {
    const res = await crear(cuerpoInscripcion(categoria.id))
    id = res.body.inscripcion.id
    codigo = res.body.codigoAcceso
  })

  test('con su código devuelve el detalle y lo que le falta para enviarse', async () => {
    const res = await request(app).get(`/api/inscripciones/${id}`).set('X-Codigo-Acceso', codigo)

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.id).toBe(id)
    expect(res.body.inscripcion.pendientes.map((p) => p.codigo)).toEqual([
      'JUGADORES_INSUFICIENTES', 'IDENTIFICACION_DT_FALTANTE', 'REGLAMENTO_NO_ACEPTADO',
    ])
  })

  test('sin código → 401 CODIGO_REQUERIDO', async () => {
    const res = await request(app).get(`/api/inscripciones/${id}`)

    expect(res.status).toBe(401)
    expect(res.body.error.codigo).toBe('CODIGO_REQUERIDO')
  })

  test('código incorrecto → 403 ACCESO_DENEGADO', async () => {
    const res = await request(app).get(`/api/inscripciones/${id}`).set('X-Codigo-Acceso', 'codigo-inventado')

    expect(res.status).toBe(403)
    expect(res.body.error.codigo).toBe('ACCESO_DENEGADO')
  })

  test('BR-ACC-05 el código de una inscripción no abre otra', async () => {
    const otra = await crear(cuerpoInscripcion(categoria.id, { equipo: { nombre: 'Otro Equipo' } }))
    const res = await request(app)
      .get(`/api/inscripciones/${otra.body.inscripcion.id}`)
      .set('X-Codigo-Acceso', codigo)

    expect(res.status).toBe(403)
  })

  test('id con formato inválido → 404', async () => {
    const res = await request(app).get('/api/inscripciones/123').set('X-Codigo-Acceso', codigo)

    expect(res.status).toBe(404)
  })
})
