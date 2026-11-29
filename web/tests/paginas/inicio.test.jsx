import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import { edicionAbierta } from '../msw/datos'
import { renderEnRuta } from '../utils'

const DIA = 86_400_000

describe('Inicio', () => {
  it('muestra la edición y sus categorías con los datos reales de la API', async () => {
    renderEnRuta('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Copa ECYD Mérida 2027' })).toBeInTheDocument()

    const sub12 = screen.getByRole('heading', { level: 3, name: 'Sub-12 Varonil' }).closest('article')
    expect(within(sub12).getByText('Varonil')).toBeInTheDocument()
    expect(within(sub12).getByText('Nacidos de 2015 a 2016')).toBeInTheDocument()
    expect(within(sub12).getByText('De 2 a 12 jugadores')).toBeInTheDocument()
    expect(within(sub12).getByText('$1,500')).toBeInTheDocument()

    const sub15 = screen.getByRole('heading', { level: 3, name: 'Sub-15 Femenil' }).closest('article')
    expect(within(sub15).getByText('$1,800')).toBeInTheDocument()
  })

  it('con inscripciones abiertas muestra la cuenta regresiva al cierre y el botón para inscribirse', async () => {
    renderEnRuta('/')

    const tarjeta = await screen.findByRole('complementary', { name: 'Periodo de inscripción' })
    expect(await within(tarjeta).findByRole('heading', { name: 'Inscripciones abiertas' })).toBeInTheDocument()
    expect(within(tarjeta).getByText(/Las inscripciones cierran el/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inscribir a mi equipo' })).toHaveAttribute('href', '/inscripcion')
  })

  it('si las inscripciones aún no abren, cuenta hacia la apertura y no ofrece inscribirse', async () => {
    const ahora = Date.now()
    server.use(
      http.get(`${API}/ediciones/activa`, () =>
        HttpResponse.json({
          edicion: edicionAbierta({
            inscripcionesAbren: new Date(ahora + 5 * DIA).toISOString(),
            inscripcionesCierran: new Date(ahora + 60 * DIA).toISOString(),
          }),
        }),
      ),
    )
    renderEnRuta('/')

    expect(await screen.findByRole('heading', { name: 'Las inscripciones abren pronto' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Inscribir a mi equipo' })).not.toBeInTheDocument()
  })

  it('si no hay edición abierta (404) lo dice sin mostrar error', async () => {
    server.use(
      http.get(`${API}/ediciones/activa`, () =>
        HttpResponse.json(
          { error: { codigo: 'SIN_EDICION_ABIERTA', mensaje: 'No hay una edición con inscripciones abiertas' } },
          { status: 404 },
        ),
      ),
    )
    renderEnRuta('/')

    expect(await screen.findByText(/Por ahora no hay inscripciones abiertas/)).toBeInTheDocument()
    expect(screen.getByText('Las categorías se publican cuando abre la siguiente edición.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Inscribir a mi equipo' })).not.toBeInTheDocument()
  })

  it('si la API falla, muestra el error y permite reintentar', async () => {
    let llamadas = 0
    server.use(
      http.get(`${API}/ediciones/activa`, () => {
        llamadas += 1
        return llamadas === 1
          ? HttpResponse.json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'x' } }, { status: 500 })
          : HttpResponse.json({ edicion: edicionAbierta() })
      }),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/')

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('Ocurrió un error en el servidor')

    await usuario.click(within(alerta).getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Sub-12 Varonil' })).toBeInTheDocument()
  })

  it('muestra los pasos y los documentos requeridos con formatos y peso', async () => {
    renderEnRuta('/')

    expect(screen.getByRole('heading', { level: 3, name: 'Sube los documentos' })).toBeInTheDocument()
    expect(screen.getByText('Acta de nacimiento')).toBeInTheDocument()
    expect(screen.getByText(/PDF, JPG o PNG · máximo 10 MB por archivo/)).toBeInTheDocument()
    await screen.findByRole('heading', { level: 1, name: 'Copa ECYD Mérida 2027' })
  })
})
