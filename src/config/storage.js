/**
 * Almacenamiento de archivos (documentos de jugadores y DT).
 *  - Fuera de pruebas: Supabase Storage, bucket privado. Solo el servidor tiene la llave.
 *  - En pruebas: almacenamiento en memoria, para no depender de la red ni ensuciar el bucket real.
 * Misma interfaz en ambos casos: subir, urlFirmada, eliminar.
 */
const env = require('./env')
const AppError = require('../utils/AppError')

const crearSupabase = () => {
  const { createClient } = require('@supabase/supabase-js')
  let cliente

  const bucket = () => {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new AppError(503, 'STORAGE_NO_CONFIGURADO', 'El almacenamiento de documentos no está configurado')
    }
    cliente ??= createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    return cliente.storage.from(env.SUPABASE_BUCKET)
  }

  const fallo = (operacion, error) => {
    console.error(`Storage (${operacion}):`, error.message)
    return new AppError(502, 'STORAGE_ERROR', 'No se pudo procesar el archivo en el almacenamiento')
  }

  return {
    async subir(ruta, contenido, mimeType) {
      const { error } = await bucket().upload(ruta, contenido, { contentType: mimeType, upsert: false })
      if (error) throw fallo('subir', error)
    },
    async urlFirmada(ruta, segundos) {
      const { data, error } = await bucket().createSignedUrl(ruta, segundos)
      if (error) throw fallo('url firmada', error)
      return data.signedUrl
    },
    async eliminar(rutas) {
      if (rutas.length === 0) return
      const { error } = await bucket().remove(rutas)
      if (error) throw fallo('eliminar', error)
    },
  }
}

const crearMemoria = () => {
  const archivos = new Map()
  return {
    archivos,
    async subir(ruta, contenido, mimeType) {
      archivos.set(ruta, { contenido, mimeType })
    },
    async urlFirmada(ruta, segundos) {
      if (!archivos.has(ruta)) throw new AppError(404, 'ARCHIVO_NO_ENCONTRADO', 'El archivo no existe')
      return `https://storage.prueba.local/${ruta}?expira=${segundos}`
    },
    async eliminar(rutas) {
      rutas.forEach((r) => archivos.delete(r))
    },
  }
}

module.exports = env.NODE_ENV === 'test' ? crearMemoria() : crearSupabase()
