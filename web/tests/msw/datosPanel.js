import { http, HttpResponse } from 'msw'
import { API, server } from './servidor'
import { inscripcionBorrador } from './datos'
import { guardarToken } from '../../src/api/sesion'

export const USUARIO_REGISTRO = { id: 'u-1', nombre: 'Registro Demo', email: 'registro@demo.local', rol: 'registro' }

export const LISTA = [
  {
    id: 'i-1', estado: 'enviada', enviadaEn: '2026-11-28T18:00:00Z', equipo: 'Tiburones Demo', institucion: 'Colegio Mar',
    ciudad: 'Progreso', categoria: 'Sub-12 Varonil', categoriaCodigo: 'SUB12V', jugadores: 6, pago: 'pagado',
  },
  {
    id: 'i-2', estado: 'aprobada', enviadaEn: '2026-11-27T18:00:00Z', equipo: 'Halcones Demo', institucion: 'Colegio Demo',
    ciudad: 'Mérida', categoria: 'Sub-12 Varonil', categoriaCodigo: 'SUB12V', jugadores: 6, pago: 'pagado',
  },
  {
    id: 'i-3', estado: 'borrador', enviadaEn: null, equipo: 'Águilas Demo', institucion: 'Instituto Sol', ciudad: 'Valladolid',
    categoria: 'Sub-15 Femenil', categoriaCodigo: 'SUB15F', jugadores: 3, pago: null,
  },
]

/** Detalle del panel: lo del responsable + historial y acciones disponibles. */
export function detallePanel(cambios = {}) {
  const base = inscripcionBorrador()
  return {
    ...base,
    id: 'i-1',
    estado: 'enviada',
    equipo: { ...base.equipo, nombre: 'Tiburones Demo' },
    enviadaEn: '2026-11-28T18:00:00Z',
    pago: { id: 'p-1', montoCentavos: 150000, moneda: 'MXN', estado: 'pagado', pagadoEn: '2026-11-28T19:00:00Z' },
    jugadores: [
      {
        id: 'j-1', nombres: 'Ana', apellidos: 'Pérez Demo', fechaNacimiento: '2015-03-14', curp: 'DEMO150314MYNRRN01',
        nombreTutor: 'Tutor Demo', telefonoTutor: '9991112233', numeroCamiseta: 7, estado: 'pendiente',
        documentos: [
          { id: 'd-1', tipo: 'acta_nacimiento', estado: 'pendiente' },
          { id: 'd-2', tipo: 'curp', estado: 'aprobado' },
          { id: 'd-3', tipo: 'foto', estado: 'rechazado', motivoRechazo: 'foto_no_valida', comentarioRechazo: 'Borrosa' },
          { id: 'd-4', tipo: 'responsiva', estado: 'pendiente' },
        ],
      },
    ],
    dt: { ...base.dt, identificacion: { id: 'd-dt', tipo: 'identificacion_oficial', estado: 'pendiente' } },
    historial: [
      { accion: 'crear_inscripcion', actorTipo: 'responsable', actorNombre: null, creadoEn: '2026-11-27T10:00:00Z' },
      { accion: 'enviar_inscripcion', actorTipo: 'responsable', actorNombre: null, estadoPrevio: 'borrador', estadoNuevo: 'enviada', creadoEn: '2026-11-28T18:00:00Z' },
      { accion: 'cambiar_estado', actorTipo: 'usuario', actorNombre: 'Registro Demo', estadoPrevio: 'enviada', estadoNuevo: 'en_revision', motivo: null, creadoEn: '2026-11-28T20:00:00Z' },
    ],
    accionesDisponibles: [{ a: 'en_revision', requiereMotivo: false }, { a: 'cambios_solicitados', requiereMotivo: true }],
    ...cambios,
  }
}

/** Panel con sesión iniciada y la API respondiendo; devuelve el registro de peticiones. */
export function panelConSesion({ usuario = USUARIO_REGISTRO, lista = LISTA, detalle = detallePanel() } = {}) {
  guardarToken('jwt-valido')
  const peticiones = []
  server.use(
    http.get(`${API}/auth/yo`, ({ request }) =>
      request.headers.get('authorization') === 'Bearer jwt-valido'
        ? HttpResponse.json({ usuario })
        : HttpResponse.json({ error: { codigo: 'TOKEN_INVALIDO', mensaje: 'Token inválido' } }, { status: 401 }),
    ),
    http.get(`${API}/admin/inscripciones`, ({ request }) => {
      const url = new URL(request.url)
      const estado = url.searchParams.get('estado')
      const categoria = url.searchParams.get('categoria')
      peticiones.push({ ruta: 'lista', estado, categoria })
      const filtradas = lista.filter((i) => (!estado || i.estado === estado) && (!categoria || i.categoriaCodigo === categoria))
      return HttpResponse.json({ total: filtradas.length, inscripciones: filtradas })
    }),
    http.get(`${API}/admin/inscripciones/:id`, ({ params }) =>
      params.id === detalle.id
        ? HttpResponse.json({ inscripcion: detalle })
        : HttpResponse.json({ error: { codigo: 'INSCRIPCION_NO_ENCONTRADA', mensaje: 'La inscripción no existe' } }, { status: 404 }),
    ),
  )
  return peticiones
}
