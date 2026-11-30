import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import { CODIGO_DEMO, inscripcionBorrador } from '../msw/datos'
import { renderEnRuta } from '../utils'
import { guardarInscripcionActual, obtenerInscripcionActual } from '../../src/api/sesion'

const ID = inscripcionBorrador().id

function apiConCodigo() {
  let codigoRecibido
  server.use(
    http.post(`${API}/inscripciones/acceso`, async ({ request }) => {
      const { codigo } = await request.json()
      return codigo === CODIGO_DEMO
        ? HttpResponse.json({ inscripcion: { id: ID, estado: 'borrador' } })
        : HttpResponse.json({ error: { codigo: 'CODIGO_INVALIDO', mensaje: 'El código de acceso no es válido' } }, { status: 403 })
    }),
    http.get(`${API}/inscripciones/${ID}`, ({ request }) => {
      codigoRecibido = request.headers.get('x-codigo-acceso')
      return HttpResponse.json({ inscripcion: inscripcionBorrador() })
    }),
  )
  return () => codigoRecibido
}

describe('Inscripción I: entrar con código', () => {
  it('sin sesión pide el código de acceso', () => {
    renderEnRuta('/mi-inscripcion')
    expect(screen.getByRole('heading', { level: 1, name: 'Entra con tu código de acceso' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Código de acceso/)).toBeInTheDocument()
  })

  it('con el código correcto entra, guarda la sesión y muestra su inscripción', async () => {
    const codigoRecibido = apiConCodigo()
    const usuario = userEvent.setup()
    renderEnRuta('/mi-inscripcion')

    await usuario.type(screen.getByLabelText(/Código de acceso/), `  ${CODIGO_DEMO}  `)
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Halcones Demo' })).toBeInTheDocument()
    expect(screen.getAllByText('Borrador').length).toBeGreaterThan(0)
    expect(screen.getByText('Se necesitan al menos 2 jugadores (hay 0)')).toBeInTheDocument()
    expect(obtenerInscripcionActual()).toEqual({ id: ID, codigo: CODIGO_DEMO })
    expect(codigoRecibido()).toBe(CODIGO_DEMO)
  })

  it('con un código incorrecto muestra el error junto al campo', async () => {
    apiConCodigo()
    const usuario = userEvent.setup()
    renderEnRuta('/mi-inscripcion')

    await usuario.type(screen.getByLabelText(/Código de acceso/), 'codigo-equivocado')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('El código de acceso no es válido')).toBeInTheDocument()
    expect(screen.getByLabelText(/Código de acceso/)).toHaveAttribute('aria-invalid', 'true')
    expect(obtenerInscripcionActual()).toBeNull()
  })

  it('sin escribir nada no llama a la API', async () => {
    const usuario = userEvent.setup()
    renderEnRuta('/mi-inscripcion')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(screen.getByText('Escribe tu código de acceso')).toBeInTheDocument()
  })

  it('con sesión guardada entra directo; puede ver su código y salir', async () => {
    apiConCodigo()
    guardarInscripcionActual({ id: ID, codigo: CODIGO_DEMO })
    const usuario = userEvent.setup()
    renderEnRuta('/mi-inscripcion')

    expect(await screen.findByRole('heading', { level: 1, name: 'Halcones Demo' })).toBeInTheDocument()
    await usuario.click(screen.getByRole('button', { name: 'Ver mi código' }))
    expect(screen.getByText(CODIGO_DEMO)).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Salir de esta inscripción' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Entra con tu código de acceso' })).toBeInTheDocument()
    expect(obtenerInscripcionActual()).toBeNull()
  })

  it('si el código guardado ya no sirve (403), lo olvida y lo vuelve a pedir', async () => {
    guardarInscripcionActual({ id: ID, codigo: 'codigo-viejo' })
    server.use(
      http.get(`${API}/inscripciones/${ID}`, () =>
        HttpResponse.json({ error: { codigo: 'ACCESO_DENEGADO', mensaje: 'x' } }, { status: 403 }),
      ),
    )
    renderEnRuta('/mi-inscripcion')

    expect(await screen.findByText(/Tu código ya no da acceso/)).toBeInTheDocument()
    expect(obtenerInscripcionActual()).toBeNull()
  })
})
