// Datos ficticios de prueba con la misma forma que devuelve la API.
const DIA = 86_400_000

/** Edición con inscripciones abiertas (las fechas se calculan respecto a hoy). */
export function edicionAbierta(cambios = {}) {
  const ahora = Date.now()
  return {
    id: '11111111-1111-4111-8111-111111111111',
    nombre: 'Copa ECYD Mérida 2027',
    anio: 2027,
    estado: 'abierta',
    inscripcionesAbren: new Date(ahora - 30 * DIA).toISOString(),
    inscripcionesCierran: new Date(ahora + 60 * DIA).toISOString(),
    fechaReferenciaEdad: '2027-01-01',
    categorias: [
      {
        id: 'cat-sub12v',
        nombre: 'Sub-12 Varonil',
        codigo: 'SUB12V',
        rama: 'varonil',
        anioNacimientoDesde: 2015,
        anioNacimientoHasta: 2016,
        minJugadores: 2,
        maxJugadores: 12,
        precioCentavos: 150000,
        moneda: 'MXN',
      },
      {
        id: 'cat-sub15f',
        nombre: 'Sub-15 Femenil',
        codigo: 'SUB15F',
        rama: 'femenil',
        anioNacimientoDesde: 2012,
        anioNacimientoHasta: 2014,
        minJugadores: 5,
        maxJugadores: 14,
        precioCentavos: 180000,
        moneda: 'MXN',
      },
    ],
    ...cambios,
  }
}
