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

module.exports = { PASSWORD_PRUEBA, limpiar, crearUsuario }
