/**
 * Datos mínimos para pruebas de integración (esquema `test`). Todo es ficticio.
 */
const bcrypt = require('bcryptjs')
const db = require('../../src/config/db')

const PASSWORD_PRUEBA = 'ClaveDePrueba123'

const TABLAS = [
  'eventos_auditoria', 'pagos', 'documentos', 'jugadores', 'inscripciones',
  'miembros_equipo', 'adultos', 'equipos', 'usuarios', 'categorias', 'ediciones',
]

/** Vacía todas las tablas del esquema de pruebas. */
const limpiar = () => db.consultar(`TRUNCATE ${TABLAS.join(', ')} CASCADE`)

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

module.exports = { PASSWORD_PRUEBA, limpiar, crearUsuario, crearEdicion, crearCategoria, cuerpoInscripcion }
