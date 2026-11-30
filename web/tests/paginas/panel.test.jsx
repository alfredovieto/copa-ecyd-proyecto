import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import { panelConSesion, USUARIO_REGISTRO } from '../msw/datosPanel'
import { renderEnRuta } from '../utils'
import { guardarToken, obtenerToken } from '../../src/api/sesion'

function apiLogin() {
  const intentos = []
  server.use(
    http.post(`${API}/auth/login`, async ({ request }) => {
      const cuerpo = await request.json()
      intentos.push(cuerpo)
      if (cuerpo.email === 'registro@demo.local' && cuerpo.password === 'clave-correcta') {
        return HttpResponse.json({ token: 'jwt-valido', tipo: 'Bearer', expiraEn: '8h', usuario: USUARIO_REGISTRO })
      }
      return HttpResponse.json({ error: { codigo: 'CREDENCIALES_INVALIDAS', mensaje: 'Correo o contraseña incorrectos' } }, { status: 401 })
    }),
  )
  return intentos
}

async function iniciarSesion(usuario, password = 'clave-correcta') {
  await usuario.type(screen.getByLabelText(/Correo/), 'registro@demo.local')
  await usuario.type(screen.getByLabelText(/Contraseña/), password)
  await usuario.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('Panel I: acceso', () => {
  it('sin sesión, el panel manda al login y después regresa a donde quería ir', async () => {
    const usuario = userEvent.setup()
    apiLogin()
    panelConSesion()
    window.sessionStorage.clear() // sin token
    const { router } = renderEnRuta('/panel?estado=enviada')

    expect(await screen.findByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/panel/login')

    await iniciarSesion(usuario)

    expect(await screen.findByRole('heading', { level: 1, name: 'Inscripciones' })).toBeInTheDocument()
    expect(router.state.location.pathname + router.state.location.search).toBe('/panel?estado=enviada')
    expect(obtenerToken()).toBe('jwt-valido')
  })

  it('con credenciales incorrectas muestra el error de la API y borra la contraseña', async () => {
    const usuario = userEvent.setup()
    apiLogin()
    renderEnRuta('/panel/login')

    await iniciarSesion(usuario, 'equivocada')

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos')
    expect(screen.getByLabelText(/Contraseña/)).toHaveValue('')
    expect(obtenerToken()).toBeNull()
  })

  it('con demasiados intentos (429) muestra el aviso del límite', async () => {
    const usuario = userEvent.setup()
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json(
          { error: { codigo: 'DEMASIADOS_INTENTOS', mensaje: 'Demasiados intentos de inicio de sesión. Intenta en 15 minutos.' } },
          { status: 429 },
        ),
      ),
    )
    renderEnRuta('/panel/login')
    await iniciarSesion(usuario)

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos de inicio de sesión. Intenta en 15 minutos.')
  })

  it('valida el formulario antes de llamar a la API', async () => {
    const usuario = userEvent.setup()
    const intentos = apiLogin()
    renderEnRuta('/panel/login')

    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByText('El correo es obligatorio')).toBeInTheDocument()
    expect(screen.getByText('La contraseña es obligatoria')).toBeInTheDocument()
    expect(screen.getByLabelText(/Correo/)).toHaveFocus()
    expect(intentos).toHaveLength(0)
  })

  it('un token vencido al abrir el panel lleva al login con aviso', async () => {
    panelConSesion()
    guardarToken('jwt-vencido')
    renderEnRuta('/panel')

    expect(await screen.findByText('Tu sesión expiró. Vuelve a iniciar sesión.')).toBeInTheDocument()
    expect(obtenerToken()).toBeNull()
  })

  it('muestra el usuario, su rol y la edición en curso; cerrar sesión borra el token', async () => {
    const usuario = userEvent.setup()
    panelConSesion()
    renderEnRuta('/panel')

    expect(await screen.findByText(/Registro Demo/)).toBeInTheDocument()
    expect(screen.getByText('Registro', { selector: '.panel-header__rol' })).toBeInTheDocument()
    expect(await screen.findByText('Copa ECYD Mérida 2027')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(obtenerToken()).toBeNull()
  })

  it('si la sesión expira mientras trabaja (401), vuelve al login', async () => {
    panelConSesion()
    server.use(
      http.get(`${API}/admin/inscripciones`, () =>
        HttpResponse.json({ error: { codigo: 'TOKEN_INVALIDO', mensaje: 'Token inválido' } }, { status: 401 }),
      ),
    )
    renderEnRuta('/panel')

    expect(await screen.findByText('Tu sesión expiró. Vuelve a iniciar sesión.')).toBeInTheDocument()
    expect(obtenerToken()).toBeNull()
  })
})

describe('Panel I: lista de inscripciones', () => {
  it('muestra la tabla con estado y pago en columnas separadas', async () => {
    panelConSesion()
    renderEnRuta('/panel')

    const tabla = await screen.findByRole('table')
    const filas = within(tabla).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(3)
    const tiburones = within(tabla).getByRole('rowheader', { name: /Tiburones Demo/ }).closest('tr')
    expect(within(tiburones).getByText('Enviada')).toBeInTheDocument()
    expect(within(tiburones).getByText('Pagado')).toBeInTheDocument()
    const aguilas = within(tabla).getByRole('rowheader', { name: /Águilas Demo/ }).closest('tr')
    expect(within(aguilas).getByText('Sin pago')).toBeInTheDocument()
    expect(screen.getByText('3 inscripciones')).toBeInTheDocument()
  })

  it('filtra por estado y categoría en la API y guarda los filtros en la URL', async () => {
    const usuario = userEvent.setup()
    const peticiones = panelConSesion()
    const { router } = renderEnRuta('/panel')
    await screen.findByRole('table')

    await usuario.selectOptions(screen.getByLabelText('Estado'), 'enviada')
    expect(await screen.findByText('1 inscripción')).toBeInTheDocument()
    expect(peticiones.at(-1)).toEqual({ ruta: 'lista', estado: 'enviada', categoria: null })
    expect(router.state.location.search).toBe('?estado=enviada')

    await usuario.selectOptions(screen.getByLabelText('Estado'), '')
    await usuario.selectOptions(await screen.findByLabelText('Categoría'), 'SUB15F')
    expect(await screen.findByRole('rowheader', { name: /Águilas Demo/ })).toBeInTheDocument()
    expect(peticiones.at(-1)).toEqual({ ruta: 'lista', estado: null, categoria: 'SUB15F' })
  })

  it('busca por equipo, institución o ciudad sin volver a llamar a la API', async () => {
    const usuario = userEvent.setup()
    const peticiones = panelConSesion()
    renderEnRuta('/panel')
    await screen.findByRole('table')
    const llamadas = peticiones.length

    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar equipo' }), 'valladolid')

    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('rowheader', { name: /Águilas Demo/ })).toBeInTheDocument()
    expect(peticiones).toHaveLength(llamadas)
  })

  it('sin resultados lo dice y permite limpiar los filtros', async () => {
    const usuario = userEvent.setup()
    panelConSesion()
    renderEnRuta('/panel')
    await screen.findByRole('table')

    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar equipo' }), 'no existe')
    expect(screen.getByText('No hay inscripciones con estos filtros.')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(screen.getAllByRole('row')).toHaveLength(4)
  })

  it('si la API falla, muestra el error y permite reintentar', async () => {
    const usuario = userEvent.setup()
    panelConSesion()
    let llamadas = 0
    server.use(
      http.get(`${API}/admin/inscripciones`, () => {
        llamadas += 1
        return llamadas === 1
          ? HttpResponse.json({ error: { codigo: 'X', mensaje: 'x' } }, { status: 500 })
          : HttpResponse.json({ total: 0, inscripciones: [] })
      }),
    )
    renderEnRuta('/panel')

    const alerta = await screen.findByRole('alert')
    await usuario.click(within(alerta).getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Todavía no hay inscripciones en esta edición.')).toBeInTheDocument()
  })
})

describe('Panel I: detalle', () => {
  it('abre el detalle desde la lista con jugadores, documentos e historial', async () => {
    const usuario = userEvent.setup()
    panelConSesion()
    renderEnRuta('/panel')

    await usuario.click(await screen.findByRole('link', { name: 'Tiburones Demo' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Tiburones Demo' })).toBeInTheDocument()
    const jugador = screen.getByRole('heading', { level: 3, name: 'Ana Pérez Demo' }).closest('article')
    expect(within(jugador).getByText('Aprobado')).toBeInTheDocument()
    expect(within(jugador).getByText('Rechazado')).toBeInTheDocument()
    expect(within(jugador).getByText(/La foto no es válida: Borrosa/)).toBeInTheDocument()

    const historial = screen.getByRole('region', { name: 'Historial' })
    expect(within(historial).getAllByRole('listitem')).toHaveLength(3)
    expect(within(historial).getByText(/cambió el estado: Enviada → En revisión/)).toBeInTheDocument()
  })

  it('una inscripción que no existe muestra el error', async () => {
    panelConSesion()
    renderEnRuta('/panel/inscripciones/no-existe')
    expect(await screen.findByText('La inscripción no existe')).toBeInTheDocument()
  })
})
