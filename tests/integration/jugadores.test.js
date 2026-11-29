const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const { limpiar, crearEdicion, crearCategoria, cuerpoInscripcion } = require('../helpers/datos')

/** CURP ficticia con formato válido cuya fecha coincide con la de nacimiento. */
const curpPara = (fecha, n = 0) => {
  const [a, m, d] = fecha.split('-')
  return `PRUE${a.slice(2)}${m}${d}HYNXX${String.fromCharCode(65 + (n % 26))}0${n % 10}`
}

const jugador = (n = 0, cambios = {}) => {
  const fechaNacimiento = cambios.fechaNacimiento ?? `2015-0${(n % 9) + 1}-15`
  return {
    nombres: `Jugador ${n}`,
    apellidos: 'Prueba',
    fechaNacimiento,
    curp: curpPara(fechaNacimiento, n),
    nombreTutor: 'Tutor Prueba',
    telefonoTutor: '9990001122',
    numeroCamiseta: n,
    ...cambios,
  }
}

let categoria
let insc

const nuevaInscripcion = async (nombre = 'Leones Prueba') => {
  const res = await request(app)
    .post('/api/inscripciones')
    .send(cuerpoInscripcion(categoria.id, { equipo: { nombre } }))
  return { id: res.body.inscripcion.id, codigo: res.body.codigoAcceso }
}

const agregar = (i, cuerpo) =>
  request(app).post(`/api/inscripciones/${i.id}/jugadores`).set('X-Codigo-Acceso', i.codigo).send(cuerpo)

beforeEach(async () => {
  await limpiar()
  const edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id) // nacidos 2015–2016, de 2 a 4 jugadores
  insc = await nuevaInscripcion()
})

describe('POST /api/inscripciones/:id/jugadores', () => {
  test('agrega un jugador en estado pendiente y aparece en el detalle', async () => {
    const res = await agregar(insc, jugador(1))

    expect(res.status).toBe(201)
    expect(res.body.jugador).toMatchObject({ nombres: 'Jugador 1', fechaNacimiento: '2015-02-15', estado: 'pendiente' })

    const detalle = await request(app).get(`/api/inscripciones/${insc.id}`).set('X-Codigo-Acceso', insc.codigo)
    expect(detalle.body.inscripcion.jugadores).toHaveLength(1)
  })

  test('acepta la CURP en minúsculas y la guarda en mayúsculas', async () => {
    const datos = jugador(1)
    const res = await agregar(insc, { ...datos, curp: datos.curp.toLowerCase() })

    expect(res.status).toBe(201)
    expect(res.body.jugador.curp).toBe(datos.curp)
  })

  test('BR-PLAYER-02 año de nacimiento fuera de la categoría → 422 EDAD_FUERA_DE_CATEGORIA', async () => {
    const res = await agregar(insc, jugador(1, { fechaNacimiento: '2013-05-10' }))

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('EDAD_FUERA_DE_CATEGORIA')
  })

  test('BR-PLAYER-10 la fecha de la CURP debe coincidir con la de nacimiento → 422', async () => {
    const res = await agregar(insc, { ...jugador(1), fechaNacimiento: '2016-01-01' })

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('CURP_NO_COINCIDE')
  })

  test('CURP con formato inválido → 400', async () => {
    const res = await agregar(insc, jugador(1, { curp: 'ABC123' }))

    expect(res.status).toBe(400)
    expect(res.body.error.detalles[0].campo).toBe('curp')
  })

  test('BR-PLAYER-03 la misma CURP en otro equipo de la edición → 409 CURP_DUPLICADA', async () => {
    const otra = await nuevaInscripcion('Pumas Prueba')
    await agregar(insc, jugador(1))
    const res = await agregar(otra, jugador(1))

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('CURP_DUPLICADA')
  })

  test('BR-TEAM-04 no se pueden agregar más jugadores que el máximo de la categoría', async () => {
    for (let n = 1; n <= 4; n++) expect((await agregar(insc, jugador(n))).status).toBe(201)
    const res = await agregar(insc, jugador(5))

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('MAXIMO_JUGADORES')
  })

  test('BR-ACC-07 una inscripción enviada ya no se puede editar → 409', async () => {
    await db.consultar(`UPDATE inscripciones SET estado = 'enviada' WHERE id = $1`, [insc.id])
    const res = await agregar(insc, jugador(1))

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCION_NO_EDITABLE')
  })

  test('BR-ACC-07 en cambios_solicitados sí se pueden corregir jugadores', async () => {
    await db.consultar(`UPDATE inscripciones SET estado = 'cambios_solicitados' WHERE id = $1`, [insc.id])
    const res = await agregar(insc, jugador(1))

    expect(res.status).toBe(201)
  })

  test('BR-CLOSE-01 con el periodo cerrado → 409', async () => {
    await db.consultar(
      `UPDATE ediciones SET inscripciones_abren = now() - interval '9 days', inscripciones_cierran = now() - interval '1 day'`,
    )
    const res = await agregar(insc, jugador(1))

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCIONES_CERRADAS')
  })

  test('sin el código de la inscripción → 401', async () => {
    const res = await request(app).post(`/api/inscripciones/${insc.id}/jugadores`).send(jugador(1))

    expect(res.status).toBe(401)
  })
})

describe('PUT y DELETE /api/inscripciones/:id/jugadores/:jugadorId', () => {
  let creado

  beforeEach(async () => {
    creado = (await agregar(insc, jugador(1))).body.jugador
  })

  const editar = (i, id, cuerpo) =>
    request(app).put(`/api/inscripciones/${i.id}/jugadores/${id}`).set('X-Codigo-Acceso', i.codigo).send(cuerpo)

  test('edita los datos y el jugador vuelve a quedar pendiente', async () => {
    await db.consultar(`UPDATE jugadores SET estado = 'cambios_solicitados' WHERE id = $1`, [creado.id])
    const res = await editar(insc, creado.id, jugador(1, { nombres: 'Nombre Corregido' }))

    expect(res.status).toBe(200)
    expect(res.body.jugador).toMatchObject({ nombres: 'Nombre Corregido', estado: 'pendiente' })
  })

  test('al editar también se validan las reglas de edad', async () => {
    const res = await editar(insc, creado.id, jugador(1, { fechaNacimiento: '2010-03-03', curp: curpPara('2010-03-03', 1) }))

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('EDAD_FUERA_DE_CATEGORIA')
  })

  test('no se puede editar el jugador de otra inscripción → 404', async () => {
    const otra = await nuevaInscripcion('Pumas Prueba')
    const res = await editar(otra, creado.id, jugador(1))

    expect(res.status).toBe(404)
    expect(res.body.error.codigo).toBe('JUGADOR_NO_ENCONTRADO')
  })

  test('id de jugador mal formado → 404', async () => {
    const res = await editar(insc, 'abc', jugador(1))

    expect(res.status).toBe(404)
  })

  test('elimina al jugador (204) y deja rastro en la auditoría', async () => {
    const res = await request(app)
      .delete(`/api/inscripciones/${insc.id}/jugadores/${creado.id}`)
      .set('X-Codigo-Acceso', insc.codigo)

    expect(res.status).toBe(204)
    expect(await db.consultarUno('SELECT id FROM jugadores WHERE id = $1', [creado.id])).toBeNull()

    const acciones = await db.consultar(
      `SELECT accion FROM eventos_auditoria WHERE entidad = 'jugador' AND entidad_id = $1 ORDER BY creado_en`,
      [creado.id],
    )
    expect(acciones.map((a) => a.accion)).toEqual(['agregar_jugador', 'eliminar_jugador'])
  })
})
