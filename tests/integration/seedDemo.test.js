/**
 * Base de demostración (npm run db:demo): 10 inscripciones por categoría en todos los estados,
 * coherentes con las reglas de negocio y con un archivo ficticio para cada documento.
 */
const request = require('supertest')
const app = require('../../src/app')
const db = require('../../src/config/db')
const storage = require('../../src/config/storage')
const { sembrar } = require('../../db/seed')
const { evaluarCompletitud } = require('../../src/services/completitud')
const { detectarTipo } = require('../../src/utils/tipoArchivo')

let codigos

beforeAll(async () => {
  process.env.SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'PruebaSeed123'
  codigos = await sembrar({ reset: true, demo: true, silencioso: true })
})

const inscripciones = () =>
  db.consultar(`
    SELECT i.id, i.estado, i.acepta_reglamento_en, i.decidida_en, i.motivo_decision, e.id AS equipo_id, e.nombre,
           c.codigo AS categoria, c.min_jugadores, c.max_jugadores, p.estado AS pago
      FROM inscripciones i
      JOIN equipos e ON e.id = i.equipo_id
      JOIN categorias c ON c.id = e.categoria_id
      LEFT JOIN pagos p ON p.inscripcion_id = i.id`)

const jugadoresCon = (equipoId) =>
  db.consultar(
    `SELECT j.id, j.nombres, j.apellidos, j.estado,
            coalesce(json_agg(json_build_object('tipo', d.tipo, 'estado', d.estado)) FILTER (WHERE d.id IS NOT NULL), '[]') AS documentos
       FROM jugadores j LEFT JOIN documentos d ON d.jugador_id = j.id AND d.sustituido_en IS NULL
      WHERE j.equipo_id = $1 GROUP BY j.id`,
    [equipoId],
  )

const documentoDt = (equipoId) =>
  db.consultarUno(
    `SELECT d.estado FROM miembros_equipo m
       JOIN documentos d ON d.adulto_id = m.adulto_id AND d.tipo = 'identificacion_oficial'
      WHERE m.equipo_id = $1 AND m.rol = 'dt'`,
    [equipoId],
  )

describe('base de demostración', () => {
  test('10 inscripciones por categoría y todos los estados representados', async () => {
    const filas = await inscripciones()
    const porCategoria = filas.reduce((acc, f) => ({ ...acc, [f.categoria]: (acc[f.categoria] ?? 0) + 1 }), {})

    expect(porCategoria).toEqual({ SUB12V: 10, SUB15V: 10, SUB15F: 10 })
    expect(new Set(filas.map((f) => f.estado))).toEqual(
      new Set(['borrador', 'enviada', 'en_revision', 'cambios_solicitados', 'aprobada', 'rechazada', 'cancelada']),
    )
    expect(Object.keys(codigos)).toHaveLength(30)
  })

  test('las enviadas y posteriores cumplen lo necesario para enviar (§5.1)', async () => {
    for (const insc of (await inscripciones()).filter((f) => f.estado !== 'borrador')) {
      const pendientes = evaluarCompletitud({
        categoria: { minJugadores: insc.minJugadores, maxJugadores: insc.maxJugadores },
        jugadores: await jugadoresCon(insc.equipoId),
        documentoDt: await documentoDt(insc.equipoId),
        aceptaReglamento: Boolean(insc.aceptaReglamentoEn),
      })
      expect({ equipo: insc.nombre, pendientes }).toEqual({ equipo: insc.nombre, pendientes: [] })
    }
  })

  test('las aprobadas cumplen lo necesario para aprobar (§5.2)', async () => {
    for (const insc of (await inscripciones()).filter((f) => f.estado === 'aprobada')) {
      const jugadores = await jugadoresCon(insc.equipoId)
      expect(jugadores.length).toBeGreaterThan(0)
      expect(jugadores.every((j) => j.estado === 'aprobado')).toBe(true)
      expect((await documentoDt(insc.equipoId)).estado).toBe('aprobado')
      expect(['pagado', 'cortesia']).toContain(insc.pago)
    }
  })

  test('el estado de cada jugador coincide con el de sus documentos', async () => {
    const jugadores = await db.consultar(`
      SELECT j.estado,
             count(d.id) FILTER (WHERE d.estado = 'aprobado')::int AS aprobados,
             count(d.id) FILTER (WHERE d.estado = 'rechazado')::int AS rechazados
        FROM jugadores j LEFT JOIN documentos d ON d.jugador_id = j.id GROUP BY j.id`)
    for (const j of jugadores) {
      const esperado = j.rechazados > 0 ? 'cambios_solicitados' : j.aprobados === 4 ? 'aprobado' : 'pendiente'
      expect(j.estado).toBe(esperado)
    }
  })

  test('las decisiones con motivo lo guardan, y nadie paga antes de enviar', async () => {
    const filas = await inscripciones()
    for (const insc of filas.filter((f) => ['rechazada', 'cambios_solicitados', 'cancelada'].includes(f.estado))) {
      expect(insc.motivoDecision).toBeTruthy()
    }
    expect(filas.filter((f) => f.estado === 'borrador' && f.pago)).toEqual([])
  })

  test('cada documento tiene su archivo ficticio en el bucket, del tipo correcto', async () => {
    const documentos = await db.consultar('SELECT tipo, ruta_storage, mime_type, tamano_bytes FROM documentos')
    expect(documentos.length).toBeGreaterThan(500)
    for (const d of documentos) {
      const archivo = storage.archivos.get(d.rutaStorage)
      expect(archivo).toBeDefined()
      expect(detectarTipo(archivo.contenido).mimeType).toBe(d.mimeType)
      expect(archivo.contenido.length).toBe(d.tamanoBytes)
      expect(d.mimeType).toBe(d.tipo === 'foto' ? 'image/png' : 'application/pdf')
    }
  })

  test('solo datos ficticios: CURP con prefijo DEMO y correos @demo.local', async () => {
    const r = await db.consultarUno(`
      SELECT (SELECT count(*) FROM jugadores WHERE curp NOT LIKE 'DEMO%')::int AS curp,
             (SELECT count(*) FROM adultos WHERE email NOT LIKE '%@demo.local')::int AS correos`)
    expect(r).toEqual({ curp: 0, correos: 0 })
  })

  test('el panel abre un documento de la demo y el responsable entra con su código', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'registro@demo.local', password: process.env.SEED_ADMIN_PASSWORD })
    const documento = await db.consultarUno(`SELECT id FROM documentos WHERE tipo = 'foto' LIMIT 1`)
    const url = await request(app)
      .get(`/api/admin/documentos/${documento.id}/url`)
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(url.status).toBe(200)

    const acceso = await request(app).post('/api/inscripciones/acceso').send({ codigo: codigos['Garzas Demo'] })
    expect(acceso.status).toBe(200)
    expect(acceso.body.inscripcion.estado).toBe('cambios_solicitados')
  })

  test('volver a cargar borra del bucket los archivos de la carga anterior', async () => {
    await sembrar({ reset: true, demo: true, silencioso: true })
    const { n } = await db.consultarUno('SELECT count(*)::int AS n FROM documentos')
    expect(storage.archivos.size).toBe(n)
  })
})
