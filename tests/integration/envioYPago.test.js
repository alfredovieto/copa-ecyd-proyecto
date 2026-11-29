const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const { limpiar, crearEdicion, crearCategoria, crearInscripcionCompleta } = require('../helpers/datos')

let edicion
let categoria

beforeEach(async () => {
  await limpiar()
  edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id, { precio: 150000 }) // de 2 a 4 jugadores, $1,500.00
})

const completa = (opciones = {}) =>
  crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, ...opciones })

const enviar = (insc, cuerpo = { aceptaReglamento: true }) =>
  request(app).post(`/api/inscripciones/${insc.id}/enviar`).set('X-Codigo-Acceso', insc.codigo).send(cuerpo)

const pagar = (insc) =>
  request(app).post(`/api/inscripciones/${insc.id}/pago/simular`).set('X-Codigo-Acceso', insc.codigo)

describe('POST /api/inscripciones/:id/enviar', () => {
  test('una inscripción completa pasa a enviada, guarda la aceptación y crea el pago pendiente', async () => {
    const insc = await completa()
    const res = await enviar(insc, { aceptaReglamento: true, versionReglamento: 'reglamento-2027-v1' })

    expect(res.status).toBe(200)
    expect(res.body.inscripcion).toMatchObject({
      estado: 'enviada',
      versionReglamento: 'reglamento-2027-v1',
      pendientes: [],
      pago: { estado: 'pendiente', montoCentavos: 150000, moneda: 'MXN' },
    })
    expect(res.body.inscripcion.enviadaEn).not.toBeNull()
    expect(res.body.inscripcion.aceptaReglamentoEn).not.toBeNull()
  })

  test('§5.1 incompleta → 422 INSCRIPCION_INCOMPLETA con la lista de lo que falta, y no cambia nada', async () => {
    const insc = await completa({ jugadores: 1, documentos: false, identificacionDt: false })
    const res = await enviar(insc)

    expect(res.status).toBe(422)
    expect(res.body.error.codigo).toBe('INSCRIPCION_INCOMPLETA')
    expect(res.body.error.detalles.map((d) => d.codigo)).toEqual([
      'JUGADORES_INSUFICIENTES', 'DOCUMENTOS_JUGADOR_FALTANTES', 'IDENTIFICACION_DT_FALTANTE',
    ])

    const fila = await db.consultarUno('SELECT estado, acepta_reglamento_en FROM inscripciones WHERE id = $1', [insc.id])
    expect(fila).toEqual({ estado: 'borrador', aceptaReglamentoEn: null })
    expect(await db.consultarUno('SELECT id FROM pagos WHERE inscripcion_id = $1', [insc.id])).toBeNull()
  })

  test('sin aceptar el reglamento → 400', async () => {
    const insc = await completa()
    const res = await enviar(insc, { aceptaReglamento: false })

    expect(res.status).toBe(400)
    expect(res.body.error.detalles[0].campo).toBe('aceptaReglamento')
  })

  test('BR-ACC-07 una inscripción ya enviada no se vuelve a enviar → 409', async () => {
    const insc = await completa()
    await enviar(insc)
    const res = await enviar(insc)

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCION_NO_EDITABLE')
  })

  test('tras una corrección (cambios_solicitados) se reenvía sin duplicar el pago', async () => {
    const insc = await completa()
    await enviar(insc)
    await db.consultar(`UPDATE inscripciones SET estado = 'cambios_solicitados' WHERE id = $1`, [insc.id])

    const res = await enviar(insc)

    expect(res.status).toBe(200)
    expect(res.body.inscripcion.estado).toBe('enviada')
    const pagos = await db.consultarUno('SELECT count(*)::int AS n FROM pagos WHERE inscripcion_id = $1', [insc.id])
    expect(pagos.n).toBe(1)
  })

  test('BR-CLOSE-01 con el periodo cerrado no se puede enviar → 409', async () => {
    const insc = await completa()
    await db.consultar(
      `UPDATE ediciones SET inscripciones_abren = now() - interval '9 days', inscripciones_cierran = now() - interval '1 day'`,
    )
    const res = await enviar(insc)

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('INSCRIPCIONES_CERRADAS')
  })

  test('registra el envío en la auditoría con el estado anterior y el nuevo', async () => {
    const insc = await completa()
    await enviar(insc)
    const evento = await db.consultarUno(
      `SELECT accion, estado_previo, estado_nuevo FROM eventos_auditoria WHERE entidad_id = $1 AND accion = 'enviar_inscripcion'`,
      [insc.id],
    )

    expect(evento).toEqual({ accion: 'enviar_inscripcion', estadoPrevio: 'borrador', estadoNuevo: 'enviada' })
  })
})

describe('POST /api/inscripciones/:id/pago/simular', () => {
  test('BR-PAY-09 en borrador todavía no se puede pagar → 409 PAGO_NO_DISPONIBLE', async () => {
    const insc = await completa()
    const res = await pagar(insc)

    expect(res.status).toBe(409)
    expect(res.body.error.codigo).toBe('PAGO_NO_DISPONIBLE')
  })

  test('con la inscripción enviada, el pago pasa a pagado', async () => {
    const insc = await completa()
    await enviar(insc)
    const res = await pagar(insc)

    expect(res.status).toBe(200)
    expect(res.body.pago).toMatchObject({ estado: 'pagado', montoCentavos: 150000 })
    expect(res.body.pago.pagadoEn).not.toBeNull()
  })

  test('BR-PAY-03 pagar no aprueba: la inscripción sigue en enviada', async () => {
    const insc = await completa()
    await enviar(insc)
    await pagar(insc)

    const fila = await db.consultarUno('SELECT estado FROM inscripciones WHERE id = $1', [insc.id])
    expect(fila.estado).toBe('enviada')
  })

  test('BR-PAY-04 es idempotente: pagar dos veces no genera un segundo cobro ni otro evento', async () => {
    const insc = await completa()
    await enviar(insc)
    const primero = await pagar(insc)
    const segundo = await pagar(insc)

    expect(segundo.status).toBe(200)
    expect(segundo.body.mensaje).toBe('El pago ya estaba registrado')
    expect(segundo.body.pago.pagadoEn).toBe(primero.body.pago.pagadoEn)

    const eventos = await db.consultarUno(
      `SELECT count(*)::int AS n FROM eventos_auditoria WHERE accion = 'pagar' AND entidad_id = $1`,
      [primero.body.pago.id],
    )
    expect(eventos.n).toBe(1)
  })

  test('sin el código de acceso → 401', async () => {
    const insc = await completa()
    const res = await request(app).post(`/api/inscripciones/${insc.id}/pago/simular`)

    expect(res.status).toBe(401)
  })
})
