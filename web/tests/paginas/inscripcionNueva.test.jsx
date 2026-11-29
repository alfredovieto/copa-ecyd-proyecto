import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import { CODIGO_DEMO, edicionAbierta, inscripcionBorrador } from '../msw/datos'
import { renderEnRuta } from '../utils'
import { obtenerInscripcionActual } from '../../src/api/sesion'

const DIA = 86_400_000

async function llenarEquipo(usuario, { nombre = 'Halcones Demo' } = {}) {
  await screen.findByRole('heading', { level: 2, name: 'Datos del equipo' })
  await usuario.type(screen.getByLabelText(/Nombre del equipo/), nombre)
  await usuario.type(screen.getByLabelText(/Institución o colegio/), 'Colegio Demo')
  await usuario.click(screen.getByRole('radio', { name: /Sub-12 Varonil/ }))
  await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
}

async function llenarResponsable(usuario) {
  await screen.findByRole('heading', { level: 2, name: 'Responsable y director técnico' })
  const responsable = screen.getByRole('group', { name: 'Responsable de la inscripción' })
  await usuario.type(within(responsable).getByLabelText(/Nombre completo/), 'Responsable Demo')
  await usuario.type(within(responsable).getByLabelText(/Correo electrónico/), 'responsable@demo.local')
  await usuario.type(within(responsable).getByLabelText(/Teléfono/), '999 123 4567')
}

describe('Inscripción I: crear el equipo', () => {
  it('muestra el progreso de los 5 pasos con el actual marcado', async () => {
    renderEnRuta('/inscripcion')
    await screen.findByRole('heading', { level: 2, name: 'Datos del equipo' })

    const progreso = screen.getByRole('navigation', { name: 'Progreso de la inscripción' })
    expect(within(progreso).getAllByRole('listitem')).toHaveLength(5)
    expect(within(progreso).getByText('Paso 1 de 5:')).toBeInTheDocument()
    expect(within(progreso).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step')
  })

  it('no deja avanzar sin los datos del equipo y explica cada error junto a su campo', async () => {
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await screen.findByRole('heading', { level: 2, name: 'Datos del equipo' })
    await usuario.clear(screen.getByLabelText(/Ciudad/))

    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    const nombre = screen.getByLabelText(/Nombre del equipo/)
    expect(nombre).toHaveAttribute('aria-invalid', 'true')
    expect(nombre).toHaveAccessibleDescription('Escribe el nombre del equipo')
    expect(nombre).toHaveFocus()
    expect(screen.getByText('Escribe la ciudad')).toBeInTheDocument()
    expect(screen.getByText('Elige la categoría')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Datos del equipo' })).toBeInTheDocument()
  })

  it('valida correo y teléfono del responsable como la API', async () => {
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await screen.findByRole('heading', { level: 2, name: 'Responsable y director técnico' })
    const responsable = screen.getByRole('group', { name: 'Responsable de la inscripción' })
    await usuario.type(within(responsable).getByLabelText(/Nombre completo/), 'Responsable Demo')
    await usuario.type(within(responsable).getByLabelText(/Correo electrónico/), 'noesreal')
    await usuario.type(within(responsable).getByLabelText(/Teléfono/), '1')

    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    expect(screen.getByText('Correo inválido')).toBeInTheDocument()
    expect(screen.getByText('El teléfono debe tener 10 dígitos')).toBeInTheDocument()
  })

  it('crea la inscripción, muestra el código una vez y lo guarda en la pestaña', async () => {
    let cuerpo
    server.use(
      http.post(`${API}/inscripciones`, async ({ request }) => {
        cuerpo = await request.json()
        return HttpResponse.json({ inscripcion: inscripcionBorrador(), codigoAcceso: CODIGO_DEMO }, { status: 201 })
      }),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')

    await llenarEquipo(usuario)
    await llenarResponsable(usuario)
    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    expect(await screen.findByRole('heading', { level: 1, name: '¡Halcones Demo quedó registrado!' })).toBeInTheDocument()
    expect(screen.getByText(CODIGO_DEMO)).toBeInTheDocument()
    expect(obtenerInscripcionActual()).toEqual({ id: inscripcionBorrador().id, codigo: CODIGO_DEMO })
    // Si el responsable también es DT, no se manda "dt" (BR-TEAM-02)
    expect(cuerpo).toEqual({
      equipo: { nombre: 'Halcones Demo', institucion: 'Colegio Demo', ciudad: 'Mérida', categoriaId: 'cat-sub12v' },
      responsable: { nombreCompleto: 'Responsable Demo', email: 'responsable@demo.local', telefono: '999 123 4567' },
    })
  })

  it('copia el código y solo deja continuar cuando confirma que lo guardó', async () => {
    server.use(
      http.post(`${API}/inscripciones`, () =>
        HttpResponse.json({ inscripcion: inscripcionBorrador(), codigoAcceso: CODIGO_DEMO }, { status: 201 }),
      ),
      http.get(`${API}/inscripciones/:id`, () => HttpResponse.json({ inscripcion: inscripcionBorrador() })),
    )
    const usuario = userEvent.setup()
    const { router } = renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await llenarResponsable(usuario)
    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))
    await screen.findByText(CODIGO_DEMO)

    await usuario.click(screen.getByRole('button', { name: 'Copiar código' }))
    expect(await navigator.clipboard.readText()).toBe(CODIGO_DEMO)
    expect(screen.getByText('Código copiado')).toBeInTheDocument()

    const continuar = screen.getByRole('button', { name: 'Continuar con los jugadores' })
    expect(continuar).toBeDisabled()
    await usuario.click(screen.getByRole('checkbox', { name: 'Ya guardé mi código en un lugar seguro' }))
    await usuario.click(continuar)

    expect(router.state.location.pathname).toBe('/mi-inscripcion')
    expect(await screen.findByRole('heading', { level: 1, name: 'Halcones Demo' })).toBeInTheDocument()
  })

  it('con un DT distinto pide y manda sus datos', async () => {
    let cuerpo
    server.use(
      http.post(`${API}/inscripciones`, async ({ request }) => {
        cuerpo = await request.json()
        return HttpResponse.json({ inscripcion: inscripcionBorrador(), codigoAcceso: CODIGO_DEMO }, { status: 201 })
      }),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await llenarResponsable(usuario)

    await usuario.click(screen.getByRole('checkbox', { name: /también es el director técnico/ }))
    const dt = screen.getByRole('group', { name: 'Director técnico (DT)' })
    await usuario.type(within(dt).getByLabelText(/Nombre completo/), 'Entrenador Demo')
    await usuario.type(within(dt).getByLabelText(/Correo electrónico/), 'dt@demo.local')
    await usuario.type(within(dt).getByLabelText(/Teléfono/), '9997654321')
    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    await screen.findByText(CODIGO_DEMO)
    expect(cuerpo.dt).toEqual({ nombreCompleto: 'Entrenador Demo', email: 'dt@demo.local', telefono: '9997654321' })
  })

  it('si el nombre del equipo ya existe (409), regresa al paso 1 y marca el campo', async () => {
    server.use(
      http.post(`${API}/inscripciones`, () =>
        HttpResponse.json(
          { error: { codigo: 'EQUIPO_DUPLICADO', mensaje: 'Ya existe un equipo con ese nombre en esta categoría' } },
          { status: 409 },
        ),
      ),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await llenarResponsable(usuario)
    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Datos del equipo' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre del equipo/)).toHaveAccessibleDescription(
      'Ya existe un equipo con ese nombre en esta categoría',
    )
    // Los datos que ya había escrito se conservan
    expect(screen.getByLabelText(/Nombre del equipo/)).toHaveValue('Halcones Demo')
  })

  it('los errores de validación de la API se muestran en sus campos', async () => {
    server.use(
      http.post(`${API}/inscripciones`, () =>
        HttpResponse.json(
          {
            error: {
              codigo: 'VALIDACION',
              mensaje: 'Los datos enviados no son válidos',
              detalles: [{ campo: 'responsable.email', mensaje: 'Correo inválido' }],
            },
          },
          { status: 400 },
        ),
      ),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await llenarResponsable(usuario)
    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))

    const responsable = screen.getByRole('group', { name: 'Responsable de la inscripción' })
    expect(await within(responsable).findByText('Correo inválido')).toBeInTheDocument()
  })

  it('evita el doble envío mientras se registra', async () => {
    let llamadas = 0
    let liberar
    server.use(
      http.post(`${API}/inscripciones`, async () => {
        llamadas += 1
        await new Promise((r) => (liberar = r))
        return HttpResponse.json({ inscripcion: inscripcionBorrador(), codigoAcceso: CODIGO_DEMO }, { status: 201 })
      }),
    )
    const usuario = userEvent.setup()
    renderEnRuta('/inscripcion')
    await llenarEquipo(usuario)
    await llenarResponsable(usuario)

    await usuario.click(screen.getByRole('button', { name: 'Registrar equipo' }))
    const boton = await screen.findByRole('button', { name: 'Registrando…' })
    expect(boton).toBeDisabled()
    await usuario.click(boton)
    liberar()

    await screen.findByText(CODIGO_DEMO)
    expect(llamadas).toBe(1)
  })

  it('fuera del periodo de inscripción no muestra el formulario', async () => {
    const ahora = Date.now()
    server.use(
      http.get(`${API}/ediciones/activa`, () =>
        HttpResponse.json({
          edicion: edicionAbierta({
            inscripcionesAbren: new Date(ahora - 60 * DIA).toISOString(),
            inscripcionesCierran: new Date(ahora - DIA).toISOString(),
          }),
        }),
      ),
    )
    renderEnRuta('/inscripcion')

    expect(await screen.findByText(/Las inscripciones cerraron el/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Datos del equipo' })).not.toBeInTheDocument()
  })
})
