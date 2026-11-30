import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import { apiRevision } from '../msw/apiRevision'
import { renderEnRuta } from '../utils'

afterEach(() => vi.restoreAllMocks())

async function abrirDetalle(opciones) {
  const api = apiRevision(opciones)
  renderEnRuta(`/panel/inscripciones/${api.detalle.id}`)
  await screen.findByRole('heading', { level: 1, name: 'Tiburones Demo' })
  return api
}

const decision = () => screen.getByRole('region', { name: 'Decisión' })
const encabezado = () => screen.getByRole('heading', { level: 1 }).closest('.ficha-encabezado')

describe('Panel II: cambios de estado', () => {
  it('muestra solo las acciones permitidas y pide confirmación antes de cambiar', async () => {
    const usuario = userEvent.setup()
    const api = await abrirDetalle()

    expect(within(decision()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Iniciar revisión', 'Solicitar cambios'])

    await usuario.click(within(decision()).getByRole('button', { name: 'Iniciar revisión' }))
    const confirmar = screen.getByRole('form', { name: 'Confirmar: Iniciar revisión' })
    expect(api.peticiones).toHaveLength(0)
    await usuario.click(within(confirmar).getByRole('button', { name: 'Sí, iniciar revisión' }))

    expect(await within(encabezado()).findByText('En revisión')).toBeInTheDocument()
    expect(api.peticiones).toEqual([{ ruta: 'transicion', cuerpo: { a: 'en_revision' } }])
    expect(within(decision()).getByRole('button', { name: 'Aprobar inscripción' })).toBeInTheDocument()
  })

  it('solicitar cambios exige motivo y lo manda a la API', async () => {
    const usuario = userEvent.setup()
    const api = await abrirDetalle()

    await usuario.click(within(decision()).getByRole('button', { name: 'Solicitar cambios' }))
    const confirmar = screen.getByRole('form', { name: 'Confirmar: Solicitar cambios' })
    await usuario.click(within(confirmar).getByRole('button', { name: 'Sí, solicitar cambios' }))
    expect(within(decision()).getByRole('alert')).toHaveTextContent('Escribe el motivo')
    expect(api.peticiones).toHaveLength(0)

    await usuario.type(within(confirmar).getByLabelText('Motivo (obligatorio)'), 'La foto de Ana está borrosa')
    await usuario.click(within(confirmar).getByRole('button', { name: 'Sí, solicitar cambios' }))

    expect(await within(encabezado()).findByText('Cambios solicitados')).toBeInTheDocument()
    expect(api.peticiones.at(-1).cuerpo).toEqual({ a: 'cambios_solicitados', motivo: 'La foto de Ana está borrosa' })
    expect(screen.getByText(/“La foto de Ana está borrosa”/)).toBeInTheDocument()
  })

  it('si no se puede aprobar (422), lista lo que falta', async () => {
    const usuario = userEvent.setup()
    await abrirDetalle({ cambios: { estado: 'en_revision' } })

    await usuario.click(within(decision()).getByRole('button', { name: 'Aprobar inscripción' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, aprobar inscripción' }))

    const alerta = await within(decision()).findByRole('alert')
    expect(alerta).toHaveTextContent('La inscripción todavía no cumple las condiciones para aprobarse')
    expect(alerta).toHaveTextContent('Jugadores aprobados: 0 de 1')
    expect(alerta).toHaveTextContent('La identificación del DT no está aprobada')
  })

  it('con todo aprobado, aprueba la inscripción', async () => {
    const usuario = userEvent.setup()
    const api = await abrirDetalle({ cambios: { estado: 'en_revision' } })
    // Aprueba los 4 documentos del jugador y la identificación del DT
    for (const nombre of ['acta de nacimiento', 'fotografía', 'carta responsiva']) {
      await usuario.click(screen.getByRole('button', { name: `Aprobar ${nombre} de Ana Pérez Demo` }))
      await screen.findByRole('button', { name: `Ver ${nombre} de Ana Pérez Demo` })
    }
    await usuario.click(screen.getByRole('button', { name: 'Aprobar identificación oficial de Responsable Demo' }))

    const jugador = screen.getByRole('heading', { level: 3, name: 'Ana Pérez Demo' }).closest('article')
    expect(await within(jugador).findAllByText('Aprobado')).toHaveLength(5) // 4 documentos + el jugador

    await usuario.click(within(decision()).getByRole('button', { name: 'Aprobar inscripción' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, aprobar inscripción' }))

    expect(await within(encabezado()).findByText('Aprobada')).toBeInTheDocument()
    expect(api.peticiones.filter((p) => p.ruta === 'revisar')).toHaveLength(4)
  })
})

describe('Panel II: revisión de documentos', () => {
  it('aprueba un documento y ya no ofrece aprobarlo de nuevo', async () => {
    const usuario = userEvent.setup()
    const api = await abrirDetalle()

    await usuario.click(screen.getByRole('button', { name: 'Aprobar acta de nacimiento de Ana Pérez Demo' }))

    expect(await screen.findByText(/Acta de nacimiento de Ana Pérez Demo: aprobado/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Aprobar acta de nacimiento de Ana Pérez Demo' })).not.toBeInTheDocument()
    expect(api.peticiones).toEqual([{ ruta: 'revisar', id: 'd-1', cuerpo: { estado: 'aprobado' } }])
  })

  it('rechazar exige motivo, y "Otro motivo" exige comentario', async () => {
    const usuario = userEvent.setup()
    const api = await abrirDetalle()

    await usuario.click(screen.getByRole('button', { name: 'Rechazar carta responsiva de Ana Pérez Demo' }))
    const form = screen.getByRole('form', { name: 'Rechazar carta responsiva de Ana Pérez Demo' })
    await usuario.click(within(form).getByRole('button', { name: 'Confirmar rechazo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Elige el motivo del rechazo.')

    await usuario.selectOptions(within(form).getByLabelText('Motivo del rechazo'), 'otro')
    await usuario.click(within(form).getByRole('button', { name: 'Confirmar rechazo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('escribe un comentario')
    expect(api.peticiones).toHaveLength(0)

    await usuario.type(within(form).getByLabelText(/Comentario para el responsable/), 'Falta la firma del tutor en la segunda hoja')
    await usuario.click(within(form).getByRole('button', { name: 'Confirmar rechazo' }))

    const jugador = screen.getByRole('heading', { level: 3, name: 'Ana Pérez Demo' }).closest('article')
    expect(await within(jugador).findByText(/Otro motivo: Falta la firma del tutor/)).toBeInTheDocument()
    expect(api.peticiones.at(-1)).toEqual({
      ruta: 'revisar',
      id: 'd-4',
      cuerpo: { estado: 'rechazado', motivoRechazo: 'otro', comentarioRechazo: 'Falta la firma del tutor en la segunda hoja' },
    })
  })

  it('"Ver" abre el documento en una pestaña nueva con la URL firmada', async () => {
    const usuario = userEvent.setup()
    const pestana = { location: { href: '' }, opener: 'x', close: vi.fn() }
    const abrir = vi.spyOn(window, 'open').mockReturnValue(pestana)
    const api = await abrirDetalle()

    await usuario.click(screen.getByRole('button', { name: 'Ver curp de Ana Pérez Demo' }))

    expect(abrir).toHaveBeenCalledWith('', '_blank')
    await vi.waitFor(() => expect(pestana.location.href).toBe('https://storage.demo/firmada/d-2'))
    expect(pestana.opener).toBeNull()
    expect(api.peticiones).toEqual([{ ruta: 'url', id: 'd-2' }])
  })

  it('si el navegador bloquea la pestaña, ofrece el enlace', async () => {
    const usuario = userEvent.setup()
    vi.spyOn(window, 'open').mockReturnValue(null)
    await abrirDetalle()

    await usuario.click(screen.getByRole('button', { name: 'Ver curp de Ana Pérez Demo' }))

    const enlace = await screen.findByRole('link', { name: 'Abrir curp de Ana Pérez Demo' })
    expect(enlace).toHaveAttribute('href', 'https://storage.demo/firmada/d-2')
    expect(enlace).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('Coordinación consulta, pero no revisa documentos ni cambia estados', async () => {
    await abrirDetalle({ usuario: { id: 'u-2', nombre: 'Coordinación Demo', email: 'coordinacion@demo.local', rol: 'coordinacion' } })

    expect(screen.queryByRole('button', { name: /^Ver / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Aprobar / })).not.toBeInTheDocument()
    expect(within(decision()).getByText(/No hay acciones disponibles para tu rol/)).toBeInTheDocument()
  })

  it('con la inscripción ya aprobada, Registro puede ver documentos pero no decidir sobre ellos', async () => {
    await abrirDetalle({ cambios: { estado: 'aprobada' } })
    expect(screen.getByRole('button', { name: 'Ver curp de Ana Pérez Demo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Aprobar / })).not.toBeInTheDocument()
    expect(screen.getByText(/solo se aprueban o rechazan con la inscripción enviada o en revisión/)).toBeInTheDocument()
  })
})

const RESUMEN = {
  edicion: { id: 'e', nombre: 'Copa ECYD Mérida 2027', anio: 2027, estado: 'abierta', inscripcionesCierran: '2027-02-01T05:59:59Z', diasParaCierre: 64 },
  totales: { inscripciones: 3, jugadores: 15 },
  porEstado: { borrador: 1, enviada: 1, en_revision: 0, cambios_solicitados: 0, aprobada: 1, rechazada: 0, cancelada: 0 },
  porCategoria: [
    { codigo: 'SUB12V', nombre: 'Sub-12 Varonil', inscripciones: 1, aprobadas: 1, enRevision: 0, borradores: 0, jugadores: 6 },
    { codigo: 'SUB15V', nombre: 'Sub-15 Varonil', inscripciones: 1, aprobadas: 0, enRevision: 1, borradores: 0, jugadores: 6 },
  ],
  pendientesDeRevision: 1,
  documentosPorRevisar: 25,
  pagos: { pendientes: 1, pagados: 1, cortesias: 0, recaudadoCentavos: 150000 },
}

describe('Panel II: resumen', () => {
  it('pone primero lo pendiente, con enlaces a la lista filtrada', async () => {
    const usuario = userEvent.setup()
    apiRevision()
    server.use(http.get(`${API}/admin/dashboard`, () => HttpResponse.json(RESUMEN)))
    const { router } = renderEnRuta('/panel/resumen')

    const pendiente = await screen.findByRole('region', { name: 'Pendiente por hacer' })
    const enviadas = within(pendiente).getByText('Enviadas sin revisar').closest('article')
    expect(within(enviadas).getByText('1')).toBeInTheDocument()
    expect(within(pendiente).getByText('Documentos por revisar').closest('article')).toHaveTextContent('25')
    expect(screen.getByText('$1,500')).toBeInTheDocument()
    expect(screen.getByText('64')).toBeInTheDocument()

    await usuario.click(within(enviadas).getByRole('link', { name: 'Ver enviadas' }))
    expect(router.state.location.pathname + router.state.location.search).toBe('/panel?estado=enviada')
  })

  it('muestra el desglose por categoría con enlace a cada una', async () => {
    apiRevision()
    server.use(http.get(`${API}/admin/dashboard`, () => HttpResponse.json(RESUMEN)))
    renderEnRuta('/panel/resumen')

    const tabla = await screen.findByRole('table')
    const fila = within(tabla).getByRole('rowheader', { name: 'Sub-15 Varonil' }).closest('tr')
    expect(within(fila).getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', '0', '1', '0', '6'])
    expect(within(fila).getByRole('link')).toHaveAttribute('href', '/panel?categoria=SUB15V')
  })

  it('si falla, permite reintentar', async () => {
    const usuario = userEvent.setup()
    apiRevision()
    let llamadas = 0
    server.use(
      http.get(`${API}/admin/dashboard`, () => {
        llamadas += 1
        return llamadas === 1 ? HttpResponse.json({ error: { codigo: 'X', mensaje: 'x' } }, { status: 500 }) : HttpResponse.json(RESUMEN)
      }),
    )
    renderEnRuta('/panel/resumen')

    await usuario.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('region', { name: 'Pendiente por hacer' })).toBeInTheDocument()
  })
})
