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

/** Detalle de una inscripción recién creada (borrador, sin jugadores), como lo devuelve la API. */
export function inscripcionBorrador(cambios = {}) {
  const categoria = edicionAbierta().categorias[0]
  return {
    id: '22222222-2222-4222-8222-222222222222',
    estado: 'borrador',
    edicion: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Copa ECYD Mérida 2027' },
    categoria,
    equipo: { id: 'eq-1', nombre: 'Halcones Demo', institucion: 'Colegio Demo', ciudad: 'Mérida' },
    responsable: { id: 'ad-1', nombreCompleto: 'Responsable Demo', email: 'responsable@demo.local', telefono: '9991234567' },
    dt: {
      id: 'ad-1',
      nombreCompleto: 'Responsable Demo',
      email: 'responsable@demo.local',
      telefono: '9991234567',
      esResponsable: true,
      identificacion: null,
    },
    jugadores: [],
    pago: null,
    pendientes: [
      { codigo: 'JUGADORES_INSUFICIENTES', mensaje: 'Se necesitan al menos 2 jugadores (hay 0)' },
      { codigo: 'IDENTIFICACION_DT_FALTANTE', mensaje: 'Falta la identificación oficial del DT' },
      { codigo: 'REGLAMENTO_NO_ACEPTADO', mensaje: 'Falta aceptar el reglamento' },
    ],
    ...cambios,
  }
}

export const CODIGO_DEMO = 'CodigoDemoDeCuarentaYTresCaracteres_abc-123'
