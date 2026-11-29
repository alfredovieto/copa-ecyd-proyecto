const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const storage = require('../../src/config/storage')
const { PASSWORD_PRUEBA, limpiar, crearUsuario, crearEdicion, crearCategoria, cuerpoInscripcion } = require('../helpers/datos')

// Archivos de prueba: solo importan sus primeros bytes
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 1)])
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 2)])
const TEXTO = Buffer.from('esto no es un pdf, aunque se llame .pdf')

let insc
let jugadorId

const subir = (tipo, contenido, nombre = 'archivo.pdf', i = insc, jId = jugadorId) => {
  const req = request(app).post(`/api/inscripciones/${i.id}/jugadores/${jId}/documentos`).set('X-Codigo-Acceso', i.codigo)
  if (tipo) req.field('tipo', tipo)
  return contenido ? req.attach('archivo', contenido, nombre) : req
}

const nuevaInscripcion = async (categoriaId, nombre) => {
  const res = await request(app).post('/api/inscripciones').send(cuerpoInscripcion(categoriaId, { equipo: { nombre } }))
  return { id: res.body.inscripcion.id, codigo: res.body.codigoAcceso }
}

let categoria

beforeEach(async () => {
  await limpiar()
  storage.archivos.clear()
  const edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id)
  insc = await nuevaInscripcion(categoria.id, 'Leones Prueba')
  const res = await request(app)
    .post(`/api/inscripciones/${insc.id}/jugadores`)
    .set('X-Codigo-Acceso', insc.codigo)
    .send({
      nombres: 'Jugador', apellidos: 'Prueba', fechaNacimiento: '2015-03-15', curp: 'PRUE150315HYNXXA00',
      nombreTutor: 'Tutor', telefonoTutor: '9990001122',
    })
  jugadorId = res.body.jugador.id
})

describe('documentos de jugador', () => {
  test('sube un PDF: queda pendiente y el archivo se guarda en Storage', async () => {
    const res = await subir('acta_nacimiento', PDF)

    expect(res.status).toBe(201)
    expect(res.body.documento).toMatchObject({
      tipo: 'acta_nacimiento', estado: 'pendiente', mimeType: 'application/pdf', tamanoBytes: PDF.length,
    })
    expect(storage.archivos.size).toBe(1)
    expect(JSON.stringify(res.body)).not.toMatch(/ruta|storage/i)
  })

  test('BR-DOC-03 subir otra vez el mismo tipo sustituye al anterior y conserva el historial', async () => {
    await subir('curp', PDF)
    const res = await subir('curp', PDF)

    expect(res.status).toBe(201)
    const filas = await db.consultar(
      `SELECT sustituido_en FROM documentos WHERE jugador_id = $1 AND tipo = 'curp' ORDER BY subido_en`,
      [jugadorId],
    )
    expect(filas).toHaveLength(2)
    expect(filas.filter((f) => f.sustituidoEn === null)).toHaveLength(1)

    const evento = await db.consultarUno(`SELECT accion FROM eventos_auditoria WHERE entidad_id = $1`, [res.body.documento.id])
    expect(evento.accion).toBe('reemplazar_documento')
  })

  test('BR-DOC-02 el tipo se valida por contenido: un texto renombrado a .pdf → 422', async () => {
    const res = await subir('acta_nacimiento', TEXTO, 'engaño.pdf')

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('TIPO_ARCHIVO_INVALIDO')
    expect(storage.archivos.size).toBe(0)
  })

  test('BR-DOC-02 la foto debe ser imagen: PDF → 422, PNG → 201', async () => {
    const pdf = await subir('foto', PDF)
    expect(pdf.status).toBe(422)
    expect(pdf.body.error.codigo).toBe('FOTO_DEBE_SER_IMAGEN')

    const png = await subir('foto', PNG, 'foto.png')
    expect(png.status).toBe(201)
    expect(png.body.documento.mimeType).toBe('image/png')
  })

  test('BR-DOC-02 más de 10 MB → 422 ARCHIVO_MUY_GRANDE', async () => {
    const grande = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(10 * 1024 * 1024 + 1)])
    const res = await subir('responsiva', grande)

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('ARCHIVO_MUY_GRANDE')
  })

  test('sin archivo → 400 ARCHIVO_REQUERIDO', async () => {
    const res = await subir('responsiva', null)

    expect(res.status).toBe(400)
    expect(res.body.error.codigo).toBe('ARCHIVO_REQUERIDO')
  })

  test('tipo de documento inválido → 400', async () => {
    const res = await subir('pasaporte', PDF)

    expect(res.status).toBe(400)
    expect(res.body.error.detalles[0].campo).toBe('tipo')
  })

  test('un documento nuevo regresa al jugador a pendiente', async () => {
    await db.consultar(`UPDATE jugadores SET estado = 'rechazado' WHERE id = $1`, [jugadorId])
    await subir('acta_nacimiento', PDF)

    const jugador = await db.consultarUno('SELECT estado FROM jugadores WHERE id = $1', [jugadorId])
    expect(jugador.estado).toBe('pendiente')
  })

  test('con la inscripción enviada ya no se suben documentos → 409', async () => {
    await db.consultar(`UPDATE inscripciones SET estado = 'enviada' WHERE id = $1`, [insc.id])
    const res = await subir('acta_nacimiento', PDF)

    expect(res.status).toBe(409)
    expect(storage.archivos.size).toBe(0)
  })

  test('no se puede subir a un jugador de otra inscripción → 404', async () => {
    const otra = await nuevaInscripcion(categoria.id, 'Pumas Prueba')
    const res = await subir('acta_nacimiento', PDF, 'a.pdf', otra, jugadorId)

    expect(res.status).toBe(404)
  })

  test('al eliminar al jugador también se borran sus archivos de Storage', async () => {
    await subir('acta_nacimiento', PDF)
    await subir('curp', PDF)
    expect(storage.archivos.size).toBe(2)

    await request(app).delete(`/api/inscripciones/${insc.id}/jugadores/${jugadorId}`).set('X-Codigo-Acceso', insc.codigo)

    expect(storage.archivos.size).toBe(0)
  })

  test('los 4 documentos completos quitan al jugador de los pendientes', async () => {
    await subir('acta_nacimiento', PDF)
    await subir('curp', PDF)
    await subir('foto', PNG, 'foto.png')
    await subir('responsiva', PDF)

    const detalle = await request(app).get(`/api/inscripciones/${insc.id}`).set('X-Codigo-Acceso', insc.codigo)
    const codigos = detalle.body.inscripcion.pendientes.map((p) => p.codigo)
    expect(codigos).not.toContain('DOCUMENTOS_JUGADOR_FALTANTES')
    expect(detalle.body.inscripcion.jugadores[0].documentos).toHaveLength(4)
  })
})

describe('identificación del DT', () => {
  test('BR-DOC-07 sube la identificación oficial y deja de aparecer como pendiente', async () => {
    const res = await request(app)
      .post(`/api/inscripciones/${insc.id}/dt/documentos`)
      .set('X-Codigo-Acceso', insc.codigo)
      .attach('archivo', PDF, 'ine.pdf')

    expect(res.status).toBe(201)
    expect(res.body.documento.tipo).toBe('identificacion_oficial')

    const detalle = await request(app).get(`/api/inscripciones/${insc.id}`).set('X-Codigo-Acceso', insc.codigo)
    expect(detalle.body.inscripcion.dt.identificacion.tipo).toBe('identificacion_oficial')
    expect(detalle.body.inscripcion.pendientes.map((p) => p.codigo)).not.toContain('IDENTIFICACION_DT_FALTANTE')
  })
})

describe('GET /api/admin/documentos/:id/url (panel)', () => {
  let documentoId

  const tokenDe = async (rol) => {
    await crearUsuario({ rol })
    const res = await request(app).post('/api/auth/login').send({ email: `${rol}@prueba.local`, password: PASSWORD_PRUEBA })
    return res.body.token
  }

  beforeEach(async () => {
    documentoId = (await subir('acta_nacimiento', PDF)).body.documento.id
  })

  test('BR-DOC-06 Registro obtiene una URL firmada de 5 minutos y queda en la auditoría', async () => {
    const token = await tokenDe('registro')
    const res = await request(app).get(`/api/admin/documentos/${documentoId}/url`).set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ expiraEnSegundos: 300 })
    expect(res.body.url).toMatch(/^https:\/\//)

    const evento = await db.consultarUno(
      `SELECT accion, actor_tipo FROM eventos_auditoria WHERE entidad_id = $1 AND accion = 'ver_documento'`,
      [documentoId],
    )
    expect(evento).toEqual({ accion: 'ver_documento', actorTipo: 'usuario' })
  })

  test('sin sesión → 401', async () => {
    const res = await request(app).get(`/api/admin/documentos/${documentoId}/url`)

    expect(res.status).toBe(401)
  })

  test('el código de acceso del responsable no sirve en el panel → 401', async () => {
    const res = await request(app).get(`/api/admin/documentos/${documentoId}/url`).set('X-Codigo-Acceso', insc.codigo)

    expect(res.status).toBe(401)
  })

  test('Coordinación no puede ver documentos → 403', async () => {
    const token = await tokenDe('coordinacion')
    const res = await request(app).get(`/api/admin/documentos/${documentoId}/url`).set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(403)
    expect(res.body.error.codigo).toBe('SIN_PERMISO')
  })

  test('documento inexistente → 404', async () => {
    const token = await tokenDe('registro')
    const res = await request(app)
      .get('/api/admin/documentos/00000000-0000-4000-8000-000000000000/url')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(404)
  })
})
