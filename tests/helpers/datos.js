/**
 * Datos mínimos para pruebas de integración (esquema `test`). Todo es ficticio.
 */
const bcrypt = require('bcryptjs')
const db = require('../../src/config/db')
const { generarCodigoAcceso, hashCodigoAcceso } = require('../../src/utils/codigoAcceso')

const PASSWORD_PRUEBA = 'ClaveDePrueba123'

const TABLAS = [
  'eventos_auditoria', 'pagos', 'documentos', 'jugadores', 'inscripciones',
  'miembros_equipo', 'adultos', 'equipos', 'usuarios', 'categorias', 'ediciones',
]

/** Vacía las tablas del esquema de pruebas (opcionalmente conserva los usuarios del panel). */
const limpiar = ({ conservarUsuarios = false } = {}) => {
  const tablas = conservarUsuarios ? TABLAS.filter((t) => t !== 'usuarios') : TABLAS
  return db.consultar(`TRUNCATE ${tablas.join(', ')}${conservarUsuarios ? '' : ' CASCADE'}`)
}

let hashPrueba
/** Crea un usuario del panel con la contraseña PASSWORD_PRUEBA. */
const crearUsuario = async ({ rol, email = `${rol}@prueba.local`, activo = true }) => {
  hashPrueba ??= await bcrypt.hash(PASSWORD_PRUEBA, 4)
  return db.consultarUno(
    `INSERT INTO usuarios (nombre, email, password_hash, rol, activo)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, nombre, email, rol`,
    [`Usuario ${rol}`, email, hashPrueba, rol, activo],
  )
}

/** Edición de prueba. Por defecto abierta, con periodo de inscripción vigente. */
const crearEdicion = async ({ anio = 2027, estado = 'abierta', abren, cierran } = {}) => {
  const ahora = Date.now()
  return db.consultarUno(
    `INSERT INTO ediciones (nombre, anio, estado, inscripciones_abren, inscripciones_cierran, fecha_referencia_edad)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, anio`,
    [
      `Copa Prueba ${anio}`, anio, estado,
      abren ?? new Date(ahora - 86_400_000), cierran ?? new Date(ahora + 30 * 86_400_000), `${anio}-01-01`,
    ],
  )
}

/** Categoría de prueba: nacidos 2015–2016, entre 2 y 4 jugadores. */
const crearCategoria = (edicionId, datos = {}) => {
  const c = { codigo: 'SUB12', nombre: 'Sub-12', desde: 2015, hasta: 2016, min: 2, max: 4, precio: 150000, activa: true, ...datos }
  return db.consultarUno(
    `INSERT INTO categorias (edicion_id, nombre, codigo, rama, anio_nacimiento_desde, anio_nacimiento_hasta,
                             min_jugadores, max_jugadores, precio_centavos, activa)
     VALUES ($1, $2, $3, 'varonil', $4, $5, $6, $7, $8, $9) RETURNING id`,
    [edicionId, c.nombre, c.codigo, c.desde, c.hasta, c.min, c.max, c.precio, c.activa],
  )
}

/** Cuerpo válido para POST /api/inscripciones. */
const cuerpoInscripcion = (categoriaId, cambios = {}) => ({
  equipo: { nombre: 'Leones Prueba', institucion: 'Colegio Prueba', ciudad: 'Mérida', categoriaId, ...cambios.equipo },
  responsable: {
    nombreCompleto: 'Ana Responsable', email: 'ana@prueba.local', telefono: '999 123 4567', ...cambios.responsable,
  },
  ...(cambios.dt ? { dt: cambios.dt } : {}),
})

let consecutivoCurp = 0

/**
 * Inscripción armada directo en la base (rápido): equipo, responsable = DT, jugadores y documentos.
 * Por defecto queda completa para enviarse: 2 jugadores con sus 4 documentos e identificación del DT.
 */
const crearInscripcionCompleta = async ({
  edicionId, categoriaId, nombre = 'Equipo Completo', jugadores = 2, documentos = true, identificacionDt = true,
  estado = 'borrador', pago = null, precio = 150000,
}) => {
  const equipo = await db.consultarUno(
    `INSERT INTO equipos (edicion_id, categoria_id, nombre, institucion, ciudad) VALUES ($1, $2, $3, 'Colegio', 'Mérida') RETURNING id`,
    [edicionId, categoriaId, nombre],
  )
  const adulto = await db.consultarUno(
    `INSERT INTO adultos (edicion_id, nombre_completo, email, telefono) VALUES ($1, 'Responsable', $2, '9990000000') RETURNING id`,
    [edicionId, `resp.${equipo.id}@prueba.local`],
  )
  await db.consultar(
    `INSERT INTO miembros_equipo (equipo_id, adulto_id, rol) VALUES ($1, $2, 'responsable'), ($1, $2, 'dt')`,
    [equipo.id, adulto.id],
  )
  const codigo = generarCodigoAcceso()
  const insc = await db.consultarUno(
    `INSERT INTO inscripciones (edicion_id, equipo_id, estado, codigo_acceso_hash) VALUES ($1, $2, $3, $4) RETURNING id`,
    [edicionId, equipo.id, estado, hashCodigoAcceso(codigo)],
  )

  const jugadorIds = []
  for (let i = 0; i < jugadores; i++) {
    consecutivoCurp += 1
    const letra = (k) => String.fromCharCode(65 + (k % 26))
    const curp = `PRUE150610HYNXX${letra(consecutivoCurp)}${letra(Math.floor(consecutivoCurp / 26))}${consecutivoCurp % 10}`
    const j = await db.consultarUno(
      `INSERT INTO jugadores (equipo_id, edicion_id, nombres, apellidos, fecha_nacimiento, curp, nombre_tutor, telefono_tutor)
       VALUES ($1, $2, $3, 'Prueba', '2015-06-10', $4, 'Tutor', '9990000000') RETURNING id`,
      [equipo.id, edicionId, `Jugador ${i + 1}`, curp],
    )
    jugadorIds.push(j.id)
    if (documentos) {
      for (const tipo of ['acta_nacimiento', 'curp', 'foto', 'responsiva']) {
        await db.consultar(
          `INSERT INTO documentos (edicion_id, jugador_id, tipo, ruta_storage, mime_type, tamano_bytes)
           VALUES ($1, $2, $3, $4, 'image/png', 100)`,
          [edicionId, j.id, tipo, `prueba/${j.id}/${tipo}.png`],
        )
      }
    }
  }
  if (identificacionDt) {
    await db.consultar(
      `INSERT INTO documentos (edicion_id, adulto_id, tipo, ruta_storage, mime_type, tamano_bytes)
       VALUES ($1, $2, 'identificacion_oficial', $3, 'application/pdf', 100)`,
      [edicionId, adulto.id, `prueba/${adulto.id}/ine.pdf`],
    )
  }

  if (pago) {
    await db.consultar(
      `INSERT INTO pagos (inscripcion_id, edicion_id, monto_centavos, estado, pagado_en) VALUES ($1, $2, $3, $4, $5)`,
      [insc.id, edicionId, precio, pago, pago === 'pagado' ? new Date() : null],
    )
  }

  return { id: insc.id, codigo, equipoId: equipo.id, adultoId: adulto.id, jugadorIds }
}

/** Inicia sesión con un usuario de prueba (lo crea si no existe) y devuelve el token. */
const tokenDe = async (app, rol) => {
  const request = require('supertest')
  const existe = await db.consultarUno('SELECT id FROM usuarios WHERE email = $1', [`${rol}@prueba.local`])
  if (!existe) await crearUsuario({ rol })
  const res = await request(app).post('/api/auth/login').send({ email: `${rol}@prueba.local`, password: PASSWORD_PRUEBA })
  return res.body.token
}

module.exports = {
  tokenDe,
  PASSWORD_PRUEBA, limpiar, crearUsuario, crearEdicion, crearCategoria, cuerpoInscripcion, crearInscripcionCompleta,
}
