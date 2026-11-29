const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const env = require('../config/env')
const db = require('../config/db')
const AppError = require('../utils/AppError')

// Hash de relleno: si el correo no existe se compara igual, para que la respuesta
// tarde lo mismo y no revele qué correos están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-que-nunca-coincide', 10)

const credencialesInvalidas = () => new AppError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos')

const usuarioPublico = ({ id, nombre, email, rol }) => ({ id, nombre, email, rol })

/**
 * Inicia sesión de un usuario del panel. Devuelve un JWT y los datos públicos del usuario.
 * Nunca devuelve el hash de la contraseña.
 */
const iniciarSesion = async ({ email, password }) => {
  const usuario = await db.consultarUno(
    'SELECT id, nombre, email, rol, activo, password_hash FROM usuarios WHERE email = $1',
    [email],
  )

  const coincide = await bcrypt.compare(password, usuario?.passwordHash ?? HASH_RELLENO)
  if (!usuario || !coincide || !usuario.activo) throw credencialesInvalidas()

  const token = jwt.sign({ rol: usuario.rol }, env.JWT_SECRET, {
    subject: usuario.id,
    expiresIn: env.JWT_EXPIRES_IN,
  })

  await db.consultar(
    `INSERT INTO eventos_auditoria (actor_tipo, actor_usuario_id, accion, entidad, entidad_id)
     VALUES ('usuario', $1, 'inicio_sesion', 'usuario', $1)`,
    [usuario.id],
  )

  return { token, tipo: 'Bearer', expiraEn: env.JWT_EXPIRES_IN, usuario: usuarioPublico(usuario) }
}

/**
 * Verifica un JWT y devuelve el usuario vigente. Se consulta la base en cada petición
 * para que un usuario desactivado pierda el acceso de inmediato.
 */
const verificarToken = async (token) => {
  let carga
  try {
    carga = jwt.verify(token, env.JWT_SECRET)
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRADO', 'La sesión expiró, vuelve a iniciar sesión')
    }
    throw new AppError(401, 'TOKEN_INVALIDO', 'Token inválido')
  }

  const usuario = await db.consultarUno('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = $1', [
    carga.sub,
  ])
  if (!usuario || !usuario.activo) throw new AppError(401, 'TOKEN_INVALIDO', 'Token inválido')

  return usuarioPublico(usuario)
}

module.exports = { iniciarSesion, verificarToken }
