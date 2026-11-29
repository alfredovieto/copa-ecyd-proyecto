const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const { limpiar, crearEdicion, crearCategoria, crearInscripcionCompleta, tokenDe } = require('../helpers/datos')

let edicion
let categoria
let insc
const tokens = {}

beforeAll(async () => {
  await limpiar()
  for (const rol of ['registro', 'coordinacion', 'admin_tecnico', 'finanzas']) tokens[rol] = await tokenDe(app, rol)
})

beforeEach(async () => {
  await limpiar({ conservarUsuarios: true })
  edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id)
  insc = await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, estado: 'enviada', pago: 'pendiente' })
})

const como = (rol) => ({
  get: (url) => request(app).get(url).set('Authorization', `Bearer ${tokens[rol]}`),
  post: (url, cuerpo) => request(app).post(url).set('Authorization', `Bearer ${tokens[rol]}`).send(cuerpo),
  patch: (url, cuerpo) => request(app).patch(url).set('Authorization', `Bearer ${tokens[rol]}`).send(cuerpo),
})

const mover = (rol, a, motivo) => como(rol).post(`/api/admin/inscripciones/${insc.id}/transicion`, { a, motivo })

const documentosDe = (columna, id) =>
  db.consultar(`SELECT id FROM documentos WHERE ${columna} = $1 AND sustituido_en IS NULL`, [id])

const aprobarTodo = async () => {
  for (const jugadorId of insc.jugadorIds) {
    for (const d of await documentosDe('jugador_id', jugadorId)) {
      await como('registro').patch(`/api/admin/documentos/${d.id}`, { estado: 'aprobado' })
    }
  }
  const [ine] = await documentosDe('adulto_id', insc.adultoId)
  await como('registro').patch(`/api/admin/documentos/${ine.id}`, { estado: 'aprobado' })
}

describe('GET /api/admin/inscripciones', () => {
  test('todos los roles del panel ven el listado', async () => {
    for (const rol of ['registro', 'coordinacion', 'admin_tecnico', 'finanzas']) {
      const res = await como(rol).get('/api/admin/inscripciones')
      expect(res.status).toBe(200)
      expect(res.body.total).toBe(1)
    }
  })

  test('filtra por estado y por categoría', async () => {
    await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, nombre: 'Otro', estado: 'borrador' })

    const enviadas = await como('registro').get('/api/admin/inscripciones?estado=enviada')
    expect(enviadas.body.inscripciones.map((i) => i.equipo)).toEqual(['Equipo Completo'])

    const porCategoria = await como('registro').get('/api/admin/inscripciones?categoria=sub12')
    expect(porCategoria.body.total).toBe(2)
    expect(porCategoria.body.inscripciones[0]).toMatchObject({ categoriaCodigo: 'SUB12', jugadores: 2 })
  })

  test('un filtro con estado inexistente → 400', async () => {
    const res = await como('registro').get('/api/admin/inscripciones?estado=inventado')

    expect(res.status).toBe(400)
  })

  test('sin sesión → 401', async () => {
    const res = await request(app).get('/api/admin/inscripciones')

    expect(res.status).toBe(401)
  })
})

describe('GET /api/admin/inscripciones/:id', () => {
  test('incluye historial y las acciones que el rol puede ejecutar', async () => {
    const registro = await como('registro').get(`/api/admin/inscripciones/${insc.id}`)
    expect(registro.status).toBe(200)
    expect(registro.body.inscripcion.accionesDisponibles.map((t) => t.a).sort()).toEqual(['cambios_solicitados', 'en_revision'])
    expect(Array.isArray(registro.body.inscripcion.historial)).toBe(true)

    const coordinacion = await como('coordinacion').get(`/api/admin/inscripciones/${insc.id}`)
    expect(coordinacion.body.inscripcion.accionesDisponibles).toEqual([])
  })
})

describe('POST /api/admin/inscripciones/:id/transicion', () => {
  test('Registro toma la inscripción (enviada → en_revision) y queda auditado con su usuario', async () => {
    const res = await mover('registro', 'en_revision')

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.estado).toBe('en_revision')
    const ultimo = res.body.inscripcion.historial.at(-1)
    expect(ultimo).toMatchObject({
      accion: 'cambiar_estado', estadoPrevio: 'enviada', estadoNuevo: 'en_revision', actorNombre: 'Usuario registro',
    })
  })

  test('una transición que no existe → 409 TRANSICION_INVALIDA', async () => {
    const res = await mover('registro', 'aprobada')

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('TRANSICION_INVALIDA')
  })

  test('Coordinación no puede cambiar estados → 403', async () => {
    const res = await mover('coordinacion', 'en_revision')

    expect(res.status).toBe(403)
  })

  test('rechazar sin motivo → 400 MOTIVO_REQUERIDO', async () => {
    await mover('registro', 'en_revision')
    const res = await mover('registro', 'rechazada')

    expect(res.status).toBe(400)
    expect(res.body.error.codigo).toBe('MOTIVO_REQUERIDO')
  })

  test('§5.2 no se aprueba con documentos sin revisar ni pago → 422 con lo que falta', async () => {
    await mover('registro', 'en_revision')
    const res = await mover('registro', 'aprobada')

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('NO_APROBABLE')
    expect(res.body.error.detalles.map((d) => d.codigo)).toEqual([
      'JUGADORES_SIN_APROBAR', 'IDENTIFICACION_DT_SIN_APROBAR', 'PAGO_PENDIENTE',
    ])
  })

  test('flujo completo: revisión, documentos aprobados, pago y aprobación', async () => {
    await mover('registro', 'en_revision')
    await aprobarTodo()
    await request(app).post(`/api/inscripciones/${insc.id}/pago/simular`).set('X-Codigo-Acceso', insc.codigo)

    const res = await mover('registro', 'aprobada')

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.estado).toBe('aprobada')
    expect(res.body.inscripcion.decididaEn).not.toBeNull()
    expect(res.body.inscripcion.jugadores.every((j) => j.estado === 'aprobado')).toBe(true)

    // El responsable ve su inscripción aprobada con su código
    const vista = await request(app).get(`/api/inscripciones/${insc.id}`).set('X-Codigo-Acceso', insc.codigo)
    expect(vista.body.inscripcion.estado).toBe('aprobada')
  })

  test('pedir cambios reabre la edición para el responsable y le muestra el motivo', async () => {
    const res = await mover('registro', 'cambios_solicitados', 'La foto del jugador 2 está borrosa')
    expect(res.status).toBe(200)

    const vista = await request(app).get(`/api/inscripciones/${insc.id}`).set('X-Codigo-Acceso', insc.codigo)
    expect(vista.body.inscripcion).toMatchObject({
      estado: 'cambios_solicitados', motivoDecision: 'La foto del jugador 2 está borrosa',
    })

    const subida = await request(app)
      .post(`/api/inscripciones/${insc.id}/dt/documentos`)
      .set('X-Codigo-Acceso', insc.codigo)
      .attach('archivo', Buffer.from('%PDF-1.4 nuevo'), 'ine.pdf')
    expect(subida.status).toBe(201)
  })

  test('solo admin_tecnico cancela una inscripción aprobada', async () => {
    await db.consultar(`UPDATE inscripciones SET estado = 'aprobada' WHERE id = $1`, [insc.id])

    expect((await mover('registro', 'cancelada', 'Baja')).status).toBe(403)
    const res = await mover('admin_tecnico', 'cancelada', 'Baja solicitada por la institución')
    expect(res.status).toBe(200)
    expect(res.body.inscripcion.estado).toBe('cancelada')
  })
})

describe('PATCH /api/admin/documentos/:id', () => {
  let doc

  beforeEach(async () => {
    ;[doc] = await documentosDe('jugador_id', insc.jugadorIds[0])
  })

  test('BR-DOC-04 rechazar con motivo deja al jugador en cambios_solicitados', async () => {
    const res = await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'rechazado', motivoRechazo: 'ilegible' })

    expect(res.status).toBe(200)
    expect(res.body.documento).toMatchObject({ estado: 'rechazado', motivoRechazo: 'ilegible' })
    expect(res.body.jugador.estado).toBe('cambios_solicitados')
  })

  test('rechazar sin motivo → 400; motivo "otro" sin comentario → 400', async () => {
    const sinMotivo = await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'rechazado' })
    expect(sinMotivo.status).toBe(400)

    const otro = await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'rechazado', motivoRechazo: 'otro' })
    expect(otro.status).toBe(400)
    expect(otro.body.error.codigo).toBe('COMENTARIO_REQUERIDO')
  })

  test('BR-PLAYER-05 con sus 4 documentos aprobados el jugador queda aprobado', async () => {
    let ultimo
    for (const d of await documentosDe('jugador_id', insc.jugadorIds[0])) {
      ultimo = await como('registro').patch(`/api/admin/documentos/${d.id}`, { estado: 'aprobado' })
    }

    expect(ultimo.body.jugador.estado).toBe('aprobado')
  })

  test('no se revisa un documento que ya fue sustituido → 409', async () => {
    await db.consultar('UPDATE documentos SET sustituido_en = now() WHERE id = $1', [doc.id])
    const res = await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'aprobado' })

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('DOCUMENTO_SUSTITUIDO')
  })

  test('no se revisan documentos de una inscripción en borrador → 409', async () => {
    await db.consultar(`UPDATE inscripciones SET estado = 'borrador' WHERE id = $1`, [insc.id])
    const res = await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'aprobado' })

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCION_NO_EN_REVISION')
  })

  test('Finanzas no puede revisar documentos → 403', async () => {
    const res = await como('finanzas').patch(`/api/admin/documentos/${doc.id}`, { estado: 'aprobado' })

    expect(res.status).toBe(403)
  })

  test('la revisión queda en la auditoría con quién la hizo', async () => {
    await como('registro').patch(`/api/admin/documentos/${doc.id}`, { estado: 'rechazado', motivoRechazo: 'sin_firma' })
    const evento = await db.consultarUno(
      `SELECT accion, estado_previo, estado_nuevo, motivo, actor_tipo FROM eventos_auditoria WHERE entidad_id = $1`,
      [doc.id],
    )

    expect(evento).toEqual({
      accion: 'revisar_documento', estadoPrevio: 'pendiente', estadoNuevo: 'rechazado', motivo: 'sin_firma', actorTipo: 'usuario',
    })
  })
})
