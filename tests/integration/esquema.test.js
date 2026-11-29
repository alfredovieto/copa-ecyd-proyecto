/**
 * Integridad impuesta por la base de datos (001_esquema_inicial.sql).
 * Cada prueba intenta guardar algo inválido y espera que PostgreSQL lo rechace,
 * aunque la API tuviera un error.
 */
const db = require('../../src/config/db')
const { sembrar } = require('../../db/seed')

const esperarRechazo = async (sql, params, restriccion) => {
  await expect(db.consultar(sql, params)).rejects.toMatchObject({ constraint: restriccion })
}

let edicion
let categoria
let equipo

beforeAll(async () => {
  process.env.SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'PruebaSeed123'
  await sembrar({ reset: true, silencioso: true })
  edicion = await db.consultarUno('SELECT id FROM ediciones WHERE anio = 2027')
  categoria = await db.consultarUno(`SELECT id FROM categorias WHERE codigo = 'SUB12V'`)
  equipo = await db.consultarUno(`SELECT id FROM equipos WHERE nombre = 'Halcones Demo'`)
})

describe('seed de demostración', () => {
  test('carga 1 edición, 3 categorías, 4 usuarios y 3 inscripciones', async () => {
    const conteo = await db.consultarUno(`
      SELECT (SELECT count(*) FROM ediciones)::int     AS ediciones,
             (SELECT count(*) FROM categorias)::int    AS categorias,
             (SELECT count(*) FROM usuarios)::int      AS usuarios,
             (SELECT count(*) FROM inscripciones)::int AS inscripciones`)
    expect(conteo).toEqual({ ediciones: 1, categorias: 3, usuarios: 4, inscripciones: 3 })
  })

  test('solo usa CURP ficticias (prefijo DEMO)', async () => {
    const reales = await db.consultarUno(`SELECT count(*)::int AS n FROM jugadores WHERE curp NOT LIKE 'DEMO%'`)
    expect(reales.n).toBe(0)
  })

  test('las contraseñas se guardan como hash bcrypt', async () => {
    const usuario = await db.consultarUno(`SELECT password_hash FROM usuarios WHERE rol = 'registro'`)
    expect(usuario.passwordHash).toMatch(/^\$2[aby]\$/)
  })
})

describe('restricciones de la base de datos', () => {
  test('BR-TEAM-03 nombre de equipo único sin importar acentos, mayúsculas ni espacios', async () => {
    await esperarRechazo(
      `INSERT INTO equipos (edicion_id, categoria_id, nombre, institucion, ciudad) VALUES ($1, $2, $3, 'X', 'Y')`,
      [edicion.id, categoria.id, '  HALCONES   démo '],
      'equipos_nombre_uq',
    )
  })

  test('BR-PLAYER-03 la misma CURP no puede repetirse en la edición', async () => {
    const existente = await db.consultarUno('SELECT curp FROM jugadores LIMIT 1')
    await esperarRechazo(
      `INSERT INTO jugadores (equipo_id, edicion_id, nombres, apellidos, fecha_nacimiento, curp, nombre_tutor, telefono_tutor)
       VALUES ($1, $2, 'A', 'B', '2015-01-01', $3, 'T', '1')`,
      [equipo.id, edicion.id, existente.curp],
      'jugadores_curp_uq',
    )
  })

  test('rechaza una CURP con formato inválido', async () => {
    await esperarRechazo(
      `INSERT INTO jugadores (equipo_id, edicion_id, nombres, apellidos, fecha_nacimiento, curp, nombre_tutor, telefono_tutor)
       VALUES ($1, $2, 'A', 'B', '2015-01-01', 'NO-ES-CURP', 'T', '1')`,
      [equipo.id, edicion.id],
      'jugadores_curp_formato_ck',
    )
  })

  test('una categoría no puede tener mínimo de jugadores mayor al máximo', async () => {
    await esperarRechazo(
      `INSERT INTO categorias (edicion_id, nombre, codigo, rama, anio_nacimiento_desde, anio_nacimiento_hasta,
                               min_jugadores, max_jugadores, precio_centavos)
       VALUES ($1, 'Mala', 'MALA', 'mixta', 2010, 2011, 20, 10, 0)`,
      [edicion.id],
      'categorias_jugadores_ck',
    )
  })

  test('BR-DOC-04 rechazo con motivo "otro" exige comentario', async () => {
    const jugador = await db.consultarUno('SELECT id FROM jugadores LIMIT 1')
    await esperarRechazo(
      `INSERT INTO documentos (edicion_id, jugador_id, tipo, ruta_storage, mime_type, tamano_bytes, estado, motivo_rechazo, sustituido_en)
       VALUES ($1, $2, 'foto', 'x', 'image/png', 10, 'rechazado', 'otro', now())`,
      [edicion.id, jugador.id],
      'documentos_otro_ck',
    )
  })

  test('BR-DOC-02 rechaza tipos de archivo no permitidos', async () => {
    const jugador = await db.consultarUno('SELECT id FROM jugadores LIMIT 1')
    await esperarRechazo(
      `INSERT INTO documentos (edicion_id, jugador_id, tipo, ruta_storage, mime_type, tamano_bytes, sustituido_en)
       VALUES ($1, $2, 'foto', 'x', 'application/zip', 10, now())`,
      [edicion.id, jugador.id],
      'documentos_mime_ck',
    )
  })

  test('solo puede haber un documento vigente por jugador y tipo', async () => {
    const doc = await db.consultarUno(`SELECT edicion_id, jugador_id FROM documentos WHERE jugador_id IS NOT NULL LIMIT 1`)
    await esperarRechazo(
      `INSERT INTO documentos (edicion_id, jugador_id, tipo, ruta_storage, mime_type, tamano_bytes)
       VALUES ($1, $2, 'curp', 'x', 'application/pdf', 10)`,
      [doc.edicionId, doc.jugadorId],
      'documentos_vigente_jugador_uq',
    )
  })

  test('BR-PAY-07 una cortesía exige motivo y autorizador', async () => {
    const insc = await db.consultarUno(`SELECT id FROM inscripciones WHERE estado = 'borrador'`)
    await esperarRechazo(
      `INSERT INTO pagos (inscripcion_id, edicion_id, monto_centavos, estado) VALUES ($1, $2, 0, 'cortesia')`,
      [insc.id, edicion.id],
      'pagos_cortesia_ck',
    )
  })

  test('la auditoría es de solo inserción: no se puede modificar ni borrar', async () => {
    await expect(db.consultar(`UPDATE eventos_auditoria SET accion = 'alterada'`)).rejects.toThrow(/solo inserción/)
    await expect(db.consultar('DELETE FROM eventos_auditoria')).rejects.toThrow(/solo inserción/)
  })
})
