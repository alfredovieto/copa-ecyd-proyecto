const request = require('supertest')
const app = require('../../src/app')
const { limpiar, crearEdicion, crearCategoria, crearInscripcionCompleta, tokenDe } = require('../helpers/datos')

const tokens = {}
let sub12
let sub15

beforeAll(async () => {
  await limpiar()
  for (const rol of ['registro', 'coordinacion', 'finanzas']) tokens[rol] = await tokenDe(app, rol)

  const edicion = await crearEdicion()
  sub12 = await crearCategoria(edicion.id, { codigo: 'SUB12', nombre: 'Sub-12', precio: 150000 })
  sub15 = await crearCategoria(edicion.id, { codigo: 'SUB15', nombre: 'Sub-15', desde: 2012, hasta: 2014, precio: 180000 })

  const base = { edicionId: edicion.id }
  await crearInscripcionCompleta({ ...base, categoriaId: sub12.id, nombre: 'A', estado: 'aprobada', pago: 'pagado', precio: 150000 })
  await crearInscripcionCompleta({ ...base, categoriaId: sub12.id, nombre: 'B', estado: 'enviada', pago: 'pendiente', jugadores: 3 })
  await crearInscripcionCompleta({ ...base, categoriaId: sub12.id, nombre: 'C', estado: 'borrador', jugadores: 1, documentos: false })
  await crearInscripcionCompleta({ ...base, categoriaId: sub15.id, nombre: 'D', estado: 'en_revision', pago: 'pagado', precio: 180000 })
})

const dashboard = (rol, query = '') =>
  request(app).get(`/api/admin/dashboard${query}`).set('Authorization', `Bearer ${tokens[rol]}`)

describe('GET /api/admin/dashboard', () => {
  test('cuenta inscripciones por estado (todos los estados aparecen, aunque sea en 0)', async () => {
    const res = await dashboard('coordinacion')

    expect(res.status).toBe(200)
    expect(res.body.porEstado).toEqual({
      borrador: 1, enviada: 1, en_revision: 1, cambios_solicitados: 0, aprobada: 1, rechazada: 0, cancelada: 0,
    })
    expect(res.body.totales).toEqual({ inscripciones: 4, jugadores: 2 + 3 + 1 + 2 })
    expect(res.body.pendientesDeRevision).toBe(2)
  })

  test('desglosa por categoría: inscripciones, aprobadas, en revisión, borradores y jugadores', async () => {
    const res = await dashboard('registro')
    const porCodigo = Object.fromEntries(res.body.porCategoria.map((c) => [c.codigo, c]))

    expect(porCodigo.SUB12).toMatchObject({ inscripciones: 3, aprobadas: 1, enRevision: 1, borradores: 1, jugadores: 6 })
    expect(porCodigo.SUB15).toMatchObject({ inscripciones: 1, aprobadas: 0, enRevision: 1, borradores: 0, jugadores: 2 })
  })

  test('cuenta los documentos por revisar solo de inscripciones enviadas o en revisión', async () => {
    const res = await dashboard('registro')

    // B: 3 jugadores × 4 + identificación del DT = 13; D: 2 × 4 + 1 = 9. A (aprobada) y C (borrador) no cuentan.
    expect(res.body.documentosPorRevisar).toBe(22)
  })

  test('resume los pagos y lo recaudado en centavos', async () => {
    const res = await dashboard('finanzas')

    expect(res.body.pagos).toEqual({ pendientes: 1, pagados: 2, cortesias: 0, recaudadoCentavos: 330000 })
  })

  test('informa la edición y los días que faltan para el cierre', async () => {
    const res = await dashboard('coordinacion')

    expect(res.body.edicion).toMatchObject({ anio: 2027, estado: 'abierta' })
    expect(res.body.edicion.diasParaCierre).toBeGreaterThan(0)
  })

  test('una edición inexistente → 404; un año inválido → 400', async () => {
    expect((await dashboard('registro', '?anio=1999')).status).toBe(404)
    expect((await dashboard('registro', '?anio=abc')).status).toBe(400)
  })

  test('sin sesión → 401', async () => {
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401)
  })
})
