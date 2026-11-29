// Formatos para mostrar datos de la API. Toda fecha se muestra en hora de Mérida.
const ZONA = 'America/Merida'

export function formatearPrecio(centavos, moneda = 'MXN') {
  if (typeof centavos !== 'number') return ''
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, maximumFractionDigits: 0 }).format(
    centavos / 100,
  )
}

export function formatearFecha(iso, opciones = {}) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: ZONA, ...opciones }).format(new Date(iso))
}

export function formatearFechaHora(iso) {
  return formatearFecha(iso, { dateStyle: 'long', timeStyle: 'short' })
}

const RAMAS = { varonil: 'Varonil', femenil: 'Femenil', mixta: 'Mixta' }
export const nombreRama = (rama) => RAMAS[rama] ?? rama

export function rangoAnios(desde, hasta) {
  return desde === hasta ? `Nacidos en ${desde}` : `Nacidos de ${desde} a ${hasta}`
}

/**
 * Tiempo que falta hasta `destino` desde `ahora`, en días, horas, minutos y segundos.
 * Si ya pasó, todo vale 0 y `terminado` es true.
 */
export function calcularRestante(destino, ahora = Date.now()) {
  let ms = Math.max(0, new Date(destino).getTime() - ahora)
  const terminado = ms === 0
  const dias = Math.floor(ms / 86_400_000)
  ms -= dias * 86_400_000
  const horas = Math.floor(ms / 3_600_000)
  ms -= horas * 3_600_000
  const minutos = Math.floor(ms / 60_000)
  ms -= minutos * 60_000
  const segundos = Math.floor(ms / 1000)
  return { dias, horas, minutos, segundos, terminado }
}

/** Situación de las inscripciones de la edición según sus fechas. */
export function situacionInscripciones(edicion, ahora = Date.now()) {
  if (!edicion) return 'sin-edicion'
  if (ahora < new Date(edicion.inscripcionesAbren).getTime()) return 'por-abrir'
  if (ahora > new Date(edicion.inscripcionesCierran).getTime()) return 'cerradas'
  return 'abiertas'
}
