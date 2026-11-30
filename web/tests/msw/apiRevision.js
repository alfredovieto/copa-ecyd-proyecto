import { http, HttpResponse } from 'msw'
import { API, server } from './servidor'
import { detallePanel, panelConSesion, USUARIO_REGISTRO } from './datosPanel'

// Misma tabla que src/utils/maquinaEstados.js del backend (solo las transiciones del panel).
const TRANSICIONES = [
  ['enviada', 'en_revision', ['registro', 'admin_tecnico'], false],
  ['enviada', 'cambios_solicitados', ['registro', 'admin_tecnico'], true],
  ['en_revision', 'aprobada', ['registro', 'admin_tecnico'], false],
  ['en_revision', 'rechazada', ['registro', 'admin_tecnico'], true],
  ['en_revision', 'cambios_solicitados', ['registro', 'admin_tecnico'], true],
  ['enviada', 'cancelada', ['admin_tecnico'], true],
]

const acciones = (estado, rol) =>
  TRANSICIONES.filter(([de, , roles]) => de === estado && roles.includes(rol)).map(([, a, , motivo]) => ({ a, requiereMotivo: motivo }))

/**
 * API del panel con estado para la revisión: documentos, transiciones y URL firmada.
 * Recalcula el estado del jugador y las acciones disponibles como la API real.
 */
export function apiRevision({ usuario = USUARIO_REGISTRO, cambios = {} } = {}) {
  const estado = { detalle: detallePanel(cambios), peticiones: [] }
  const d = estado.detalle
  d.accionesDisponibles = acciones(d.estado, usuario.rol)
  panelConSesion({ usuario, detalle: d })

  const todosLosDocs = () => [...d.jugadores.flatMap((j) => j.documentos), d.dt.identificacion].filter(Boolean)
  const recalcularJugadores = () => {
    for (const j of d.jugadores) {
      const estados = j.documentos.map((x) => x.estado)
      j.estado = estados.includes('rechazado') ? 'cambios_solicitados' : estados.length === 4 && estados.every((e) => e === 'aprobado') ? 'aprobado' : 'pendiente'
    }
  }

  server.use(
    http.get(`${API}/admin/inscripciones/${d.id}`, () => HttpResponse.json({ inscripcion: structuredClone(d) })),
    http.get(`${API}/admin/documentos/:id/url`, ({ params }) => {
      estado.peticiones.push({ ruta: 'url', id: params.id })
      return HttpResponse.json({ url: `https://storage.demo/firmada/${params.id}`, expiraEnSegundos: 300 })
    }),
    http.patch(`${API}/admin/documentos/:id`, async ({ params, request }) => {
      const cuerpo = await request.json()
      estado.peticiones.push({ ruta: 'revisar', id: params.id, cuerpo })
      const doc = todosLosDocs().find((x) => x.id === params.id)
      Object.assign(doc, { estado: cuerpo.estado, motivoRechazo: cuerpo.motivoRechazo ?? null, comentarioRechazo: cuerpo.comentarioRechazo ?? null })
      recalcularJugadores()
      return HttpResponse.json({ documento: doc })
    }),
    http.post(`${API}/admin/inscripciones/${d.id}/transicion`, async ({ request }) => {
      const cuerpo = await request.json()
      estado.peticiones.push({ ruta: 'transicion', cuerpo })
      const t = TRANSICIONES.find(([de, a]) => de === d.estado && a === cuerpo.a)
      if (t[3] && !cuerpo.motivo) {
        return HttpResponse.json({ error: { codigo: 'MOTIVO_REQUERIDO', mensaje: 'Pasar a este estado exige escribir el motivo' } }, { status: 400 })
      }
      if (cuerpo.a === 'aprobada') {
        const faltantes = []
        const aprobados = d.jugadores.filter((j) => j.estado === 'aprobado').length
        if (aprobados < d.jugadores.length) faltantes.push({ codigo: 'JUGADORES_SIN_APROBAR', mensaje: `Jugadores aprobados: ${aprobados} de ${d.jugadores.length}` })
        if (d.dt.identificacion?.estado !== 'aprobado') faltantes.push({ codigo: 'IDENTIFICACION_DT_SIN_APROBAR', mensaje: 'La identificación del DT no está aprobada' })
        if (faltantes.length) {
          return HttpResponse.json(
            { error: { codigo: 'NO_APROBABLE', mensaje: 'La inscripción todavía no cumple las condiciones para aprobarse', detalles: faltantes } },
            { status: 422 },
          )
        }
      }
      d.historial.push({ accion: 'cambiar_estado', actorTipo: 'usuario', actorNombre: usuario.nombre, estadoPrevio: d.estado, estadoNuevo: cuerpo.a, motivo: cuerpo.motivo ?? null, creadoEn: new Date().toISOString() })
      d.estado = cuerpo.a
      if (cuerpo.motivo) d.motivoDecision = cuerpo.motivo
      d.accionesDisponibles = acciones(d.estado, usuario.rol)
      return HttpResponse.json({ inscripcion: structuredClone(d) })
    }),
  )
  return estado
}
