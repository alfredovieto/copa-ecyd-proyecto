import { http, HttpResponse } from 'msw'
import { API, server } from './servidor'
import { CODIGO_DEMO, inscripcionBorrador } from './datos'
import { guardarInscripcionActual } from '../../src/api/sesion'

const DOCS = ['acta_nacimiento', 'curp', 'foto', 'responsiva']

/**
 * API simulada con estado para una inscripción: guarda jugadores y documentos en memoria
 * y recalcula lo que falta, como la API real. Deja la sesión del responsable abierta.
 */
export function apiInscripcionConEstado(cambios = {}) {
  const estado = { inscripcion: inscripcionBorrador(cambios), peticiones: [] }
  const id = estado.inscripcion.id
  let consecutivo = 0

  const recalcular = () => {
    const { categoria, jugadores, dt } = estado.inscripcion
    const pendientes = []
    if (jugadores.length < categoria.minJugadores) {
      pendientes.push({
        codigo: 'JUGADORES_INSUFICIENTES',
        mensaje: `Se necesitan al menos ${categoria.minJugadores} jugadores (hay ${jugadores.length})`,
      })
    }
    for (const j of jugadores) {
      const faltan = DOCS.filter((t) => !j.documentos.some((d) => d.tipo === t))
      if (faltan.length) {
        pendientes.push({
          codigo: 'DOCUMENTOS_JUGADOR_FALTANTES',
          jugadorId: j.id,
          faltantes: faltan,
          mensaje: `A ${j.nombres} ${j.apellidos} le faltan: ${faltan.join(', ')}`,
        })
      }
    }
    if (!dt.identificacion) pendientes.push({ codigo: 'IDENTIFICACION_DT_FALTANTE', mensaje: 'Falta la identificación oficial del DT' })
    if (!estado.inscripcion.aceptaReglamentoEn) {
      pendientes.push({ codigo: 'REGLAMENTO_NO_ACEPTADO', mensaje: 'Falta aceptar el reglamento' })
    }
    estado.inscripcion.pendientes = pendientes
  }

  /** Lo que haría la API al recibir un documento (lo usan los mocks de subida). */
  estado.registrarDocumento = (jugadorId, tipo) => {
    const documento = { id: `doc-${++consecutivo}`, tipo, estado: 'pendiente', motivoRechazo: null, comentarioRechazo: null }
    if (jugadorId) {
      const jugador = estado.inscripcion.jugadores.find((j) => j.id === jugadorId)
      jugador.documentos = [...jugador.documentos.filter((d) => d.tipo !== tipo), documento]
    } else {
      estado.inscripcion.dt.identificacion = documento
    }
    recalcular()
    return documento
  }

  estado.agregarJugadorDirecto = (datos) => {
    const jugador = { id: `jug-${++consecutivo}`, estado: 'pendiente', documentos: [], numeroCamiseta: null, ...datos }
    estado.inscripcion.jugadores.push(jugador)
    recalcular()
    return jugador
  }

  /** Deja la inscripción lista para enviarse: jugadores mínimos con sus 4 documentos e identificación del DT. */
  estado.completar = () => {
    const { minJugadores } = estado.inscripcion.categoria
    for (let i = estado.inscripcion.jugadores.length; i < minJugadores; i += 1) {
      estado.agregarJugadorDirecto({ ...JUGADOR_DEMO, nombres: `Jugador ${i + 1}`, curp: `DEMO15031${i}MYNRRN01` })
    }
    for (const j of estado.inscripcion.jugadores) for (const t of DOCS) estado.registrarDocumento(j.id, t)
    estado.registrarDocumento(null, 'identificacion_oficial')
  }

  recalcular()
  guardarInscripcionActual({ id, codigo: CODIGO_DEMO })

  server.use(
    http.get(`${API}/inscripciones/${id}`, () => HttpResponse.json({ inscripcion: structuredClone(estado.inscripcion) })),
    http.post(`${API}/inscripciones/${id}/jugadores`, async ({ request }) => {
      const cuerpo = await request.json()
      estado.peticiones.push({ metodo: 'POST', cuerpo })
      if (estado.inscripcion.jugadores.some((j) => j.curp === cuerpo.curp)) {
        return HttpResponse.json(
          { error: { codigo: 'CURP_DUPLICADA', mensaje: 'Esa CURP ya está registrada en otro equipo de esta edición' } },
          { status: 409 },
        )
      }
      const jugador = estado.agregarJugadorDirecto(cuerpo)
      return HttpResponse.json({ jugador }, { status: 201 })
    }),
    http.put(`${API}/inscripciones/${id}/jugadores/:jugadorId`, async ({ request, params }) => {
      const cuerpo = await request.json()
      estado.peticiones.push({ metodo: 'PUT', jugadorId: params.jugadorId, cuerpo })
      const jugador = estado.inscripcion.jugadores.find((j) => j.id === params.jugadorId)
      Object.assign(jugador, cuerpo)
      recalcular()
      return HttpResponse.json({ jugador })
    }),
    http.post(`${API}/inscripciones/${id}/enviar`, async ({ request }) => {
      const cuerpo = await request.json()
      estado.peticiones.push({ metodo: 'POST', ruta: 'enviar', cuerpo })
      const faltan = estado.inscripcion.pendientes.filter((p) => p.codigo !== 'REGLAMENTO_NO_ACEPTADO')
      if (faltan.length > 0) {
        return HttpResponse.json(
          { error: { codigo: 'INSCRIPCION_INCOMPLETA', mensaje: 'A la inscripción todavía le faltan datos', detalles: faltan } },
          { status: 422 },
        )
      }
      const ahora = new Date().toISOString()
      Object.assign(estado.inscripcion, { estado: 'enviada', enviadaEn: ahora, aceptaReglamentoEn: ahora, versionReglamento: cuerpo.versionReglamento })
      const { precioCentavos, moneda } = estado.inscripcion.categoria
      estado.inscripcion.pago ??= { id: 'pago-1', montoCentavos: precioCentavos, moneda, estado: 'pendiente', pagadoEn: null }
      recalcular()
      return HttpResponse.json({ inscripcion: structuredClone(estado.inscripcion) })
    }),
    http.post(`${API}/inscripciones/${id}/pago/simular`, () => {
      estado.peticiones.push({ metodo: 'POST', ruta: 'pago' })
      const { pago } = estado.inscripcion
      if (!pago) {
        return HttpResponse.json(
          { error: { codigo: 'PAGO_NO_DISPONIBLE', mensaje: 'El pago se habilita al enviar la inscripción (estado actual: borrador)' } },
          { status: 409 },
        )
      }
      const yaEstabaPagado = pago.estado !== 'pendiente'
      if (!yaEstabaPagado) Object.assign(pago, { estado: 'pagado', pagadoEn: new Date().toISOString() })
      return HttpResponse.json({ pago, mensaje: yaEstabaPagado ? 'El pago ya estaba registrado' : 'Pago simulado registrado' })
    }),
    http.delete(`${API}/inscripciones/${id}/jugadores/:jugadorId`, ({ params }) => {
      estado.peticiones.push({ metodo: 'DELETE', jugadorId: params.jugadorId })
      estado.inscripcion.jugadores = estado.inscripcion.jugadores.filter((j) => j.id !== params.jugadorId)
      recalcular()
      return new HttpResponse(null, { status: 204 })
    }),
  )

  return estado
}

export const JUGADOR_DEMO = {
  nombres: 'Ana',
  apellidos: 'Pérez Demo',
  fechaNacimiento: '2015-03-14',
  curp: 'DEMO150314MYNRRN01',
  nombreTutor: 'Tutor Demo',
  telefonoTutor: '9991112233',
}
