const { Pool, types } = require('pg')
const env = require('./env')

// Las columnas DATE se devuelven como texto 'YYYY-MM-DD' (sin conversión a zona horaria).
types.setTypeParser(1082, (valor) => valor)

/**
 * Separa el parámetro ?schema=<nombre> de la URL (no es un parámetro de PostgreSQL)
 * para fijarlo como search_path en cada conexión.
 */
const prepararConexion = (url) => {
  const u = new URL(url)
  const schema = u.searchParams.get('schema')
  u.searchParams.delete('schema')
  u.searchParams.delete('pgbouncer')
  if (schema && !/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new Error(`Nombre de esquema inválido: ${schema}`)
  }
  return { connectionString: u.toString(), schema }
}

const aCamel = (texto) => texto.replace(/_([a-z])/g, (_, letra) => letra.toUpperCase())

const filasACamel = (filas) =>
  filas.map((fila) => Object.fromEntries(Object.entries(fila).map(([k, v]) => [aCamel(k), v])))

const urlActiva = () => (env.NODE_ENV === 'test' ? env.DATABASE_URL_TEST : env.DATABASE_URL)

let pool
let esquemaActivo
const preparados = new WeakSet()

/**
 * Pool único de conexiones para toda la app. Se crea en el primer uso.
 * En producción apunta al pooler de Supabase (modo transacción, puerto 6543).
 */
const obtenerPool = () => {
  if (pool) return pool

  const url = urlActiva()
  if (!url) {
    const variable = env.NODE_ENV === 'test' ? 'DATABASE_URL_TEST' : 'DATABASE_URL'
    throw new Error(`Falta la variable ${variable} para conectarse a la base de datos`)
  }

  const { connectionString, schema } = prepararConexion(url)
  const local = /localhost|127\.0\.0\.1/.test(connectionString)
  esquemaActivo = schema

  pool = new Pool({
    connectionString,
    max: env.NODE_ENV === 'test' ? 4 : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: local ? false : { rejectUnauthorized: false },
  })

  return pool
}

/**
 * Toma una conexión del pool. Si la URL trae ?schema=, fija el search_path
 * la primera vez que se usa esa conexión (solo pruebas, con el pooler en modo sesión).
 */
const conectar = async () => {
  const cliente = await obtenerPool().connect()
  if (esquemaActivo && !preparados.has(cliente)) {
    await cliente.query(`SET search_path TO ${esquemaActivo}, public`)
    preparados.add(cliente)
  }
  return cliente
}

/** Ejecuta una consulta parametrizada y devuelve las filas con llaves en camelCase. */
const consultar = async (texto, parametros = [], cliente) => {
  if (cliente) return filasACamel((await cliente.query(texto, parametros)).rows)

  const propio = await conectar()
  try {
    return filasACamel((await propio.query(texto, parametros)).rows)
  } finally {
    propio.release()
  }
}

/** Igual que consultar, pero devuelve solo la primera fila (o null). */
const consultarUno = async (texto, parametros = [], cliente) => {
  const filas = await consultar(texto, parametros, cliente)
  return filas[0] ?? null
}

/**
 * Ejecuta `trabajo(cliente)` dentro de una transacción: COMMIT si termina bien,
 * ROLLBACK si lanza error. Úsalo para todo cambio de estado + su auditoría.
 */
const transaccion = async (trabajo) => {
  const cliente = await conectar()
  try {
    await cliente.query('BEGIN')
    const resultado = await trabajo(cliente)
    await cliente.query('COMMIT')
    return resultado
  } catch (error) {
    await cliente.query('ROLLBACK')
    throw error
  } finally {
    cliente.release()
  }
}

const cerrar = async () => {
  if (pool) {
    await pool.end()
    pool = undefined
    esquemaActivo = undefined
  }
}

module.exports = { consultar, consultarUno, transaccion, cerrar, prepararConexion, obtenerPool }
