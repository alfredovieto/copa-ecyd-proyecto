// @vitest-environment node
// Pruebas del cliente HTTP con el fetch y FormData nativos de Node: jsdom no puede mandar
// archivos por multipart en Node 24 (en el navegador real no existe ese problema).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse, delay } from 'msw'
import { API, server } from '../msw/servidor'
import { configurarCliente, construirUrl, solicitar } from '../../src/api/cliente'
import { ApiError, MENSAJES } from '../../src/api/errores'
import { servidorDespertando } from '../../src/api/estadoServidor'
import { alExpirarSesion, guardarToken, obtenerToken } from '../../src/api/sesion'

beforeEach(() => configurarCliente({ lentoMs: 4000, timeoutMs: 70000, reintentoMs: 1 }))

describe('cliente de la API', () => {
  it('envía JSON y devuelve el cuerpo de la respuesta', async () => {
    let recibido
    server.use(
      http.post(`${API}/inscripciones`, async ({ request }) => {
        recibido = { tipo: request.headers.get('content-type'), cuerpo: await request.json() }
        return HttpResponse.json({ ok: true }, { status: 201 })
      }),
    )

    await expect(solicitar('/inscripciones', { metodo: 'POST', cuerpo: { a: 1 } })).resolves.toEqual({ ok: true })
    expect(recibido).toEqual({ tipo: 'application/json', cuerpo: { a: 1 } })
  })

  it('manda el JWT del panel y el código de acceso del responsable en sus encabezados', async () => {
    let encabezados
    server.use(
      http.get(`${API}/x`, ({ request }) => {
        encabezados = {
          auth: request.headers.get('authorization'),
          codigo: request.headers.get('x-codigo-acceso'),
        }
        return HttpResponse.json({})
      }),
    )

    await solicitar('/x', { token: 'jwt-123', codigoAcceso: 'codigo-abc' })
    expect(encabezados).toEqual({ auth: 'Bearer jwt-123', codigo: 'codigo-abc' })
  })

  it('sube archivos como multipart/form-data sin forzar el Content-Type', async () => {
    let datos
    server.use(
      http.post(`${API}/subir`, async ({ request }) => {
        const formulario = await request.formData()
        datos = {
          tipo: request.headers.get('content-type'),
          campoTipo: formulario.get('tipo'),
          nombre: formulario.get('archivo').name,
        }
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    const formulario = new FormData()
    formulario.append('tipo', 'foto')
    const foto = new File(['x'], 'foto.png', { type: 'image/png' })
    formulario.append('archivo', foto, foto.name)

    await solicitar('/subir', { metodo: 'POST', formulario })
    expect(datos.tipo).toMatch(/^multipart\/form-data; boundary=/)
    expect(datos).toMatchObject({ campoTipo: 'foto', nombre: 'foto.png' })
  })

  it('devuelve null en un 204', async () => {
    server.use(http.delete(`${API}/jugador`, () => new HttpResponse(null, { status: 204 })))
    await expect(solicitar('/jugador', { metodo: 'DELETE' })).resolves.toBeNull()
  })

  it('omite los filtros vacíos de la query string', () => {
    expect(construirUrl('/admin/inscripciones', { estado: 'enviada', categoria: '', anio: undefined })).toBe(
      `${API}/admin/inscripciones?estado=enviada`,
    )
  })
})

describe('traducción de errores', () => {
  it('un 400 de validación trae los mensajes por campo', async () => {
    server.use(
      http.post(`${API}/inscripciones`, () =>
        HttpResponse.json(
          {
            error: {
              codigo: 'VALIDACION',
              mensaje: 'Los datos enviados no son válidos',
              detalles: [
                { campo: 'equipo.nombre', mensaje: 'El nombre del equipo es obligatorio' },
                { campo: 'responsable.telefono', mensaje: 'El teléfono debe tener 10 dígitos' },
              ],
            },
          },
          { status: 400 },
        ),
      ),
    )

    const error = await solicitar('/inscripciones', { metodo: 'POST', cuerpo: {} }).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.esValidacion).toBe(true)
    expect(error.campos).toEqual({
      'equipo.nombre': 'El nombre del equipo es obligatorio',
      'responsable.telefono': 'El teléfono debe tener 10 dígitos',
    })
  })

  it.each([
    [403, 'ACCESO_DENEGADO', 'No tienes acceso a esta inscripción'],
    [404, 'INSCRIPCION_NO_ENCONTRADA', 'La inscripción no existe'],
    [409, 'CURP_DUPLICADA', 'Esa CURP ya está registrada en otro equipo de esta edición'],
    [422, 'INSCRIPCION_INCOMPLETA', 'La inscripción todavía no está completa'],
    [429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos de inicio de sesión. Intenta en 15 minutos.'],
  ])('un %i conserva el código y el mensaje de negocio de la API', async (status, codigo, mensaje) => {
    server.use(http.post(`${API}/x`, () => HttpResponse.json({ error: { codigo, mensaje } }, { status })))

    const error = await solicitar('/x', { metodo: 'POST' }).catch((e) => e)
    expect(error).toMatchObject({ status, codigo, message: mensaje, esValidacion: false })
  })

  it('un 500 nunca muestra el detalle del servidor', async () => {
    server.use(
      http.post(`${API}/x`, () =>
        HttpResponse.json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'detalle interno', stack: '...' } }, { status: 500 }),
      ),
    )

    const error = await solicitar('/x', { metodo: 'POST' }).catch((e) => e)
    expect(error.status).toBe(500)
    expect(error.message).toBe(MENSAJES.ERROR_SERVIDOR)
  })

  it('una respuesta de error sin el formato esperado da un mensaje genérico', async () => {
    server.use(http.post(`${API}/x`, () => new HttpResponse('<html>Bad gateway</html>', { status: 418 })))

    const error = await solicitar('/x', { metodo: 'POST' }).catch((e) => e)
    expect(error).toMatchObject({ status: 418, codigo: 'RESPUESTA_INVALIDA', message: MENSAJES.RESPUESTA_INVALIDA })
  })
})

describe('Render dormido y fallas de red', () => {
  it('reintenta una vez un GET que falla por un 503 y devuelve la segunda respuesta', async () => {
    let llamadas = 0
    server.use(
      http.get(`${API}/ediciones/activa`, () => {
        llamadas += 1
        return llamadas === 1
          ? HttpResponse.json({ error: { codigo: 'X', mensaje: 'x' } }, { status: 503 })
          : HttpResponse.json({ edicion: { anio: 2027 } })
      }),
    )

    await expect(solicitar('/ediciones/activa')).resolves.toEqual({ edicion: { anio: 2027 } })
    expect(llamadas).toBe(2)
  })

  it('no reintenta un POST, para no duplicar datos', async () => {
    let llamadas = 0
    server.use(
      http.post(`${API}/inscripciones`, () => {
        llamadas += 1
        return HttpResponse.json({ error: { codigo: 'X', mensaje: 'x' } }, { status: 503 })
      }),
    )

    await expect(solicitar('/inscripciones', { metodo: 'POST', cuerpo: {} })).rejects.toMatchObject({ status: 503 })
    expect(llamadas).toBe(1)
  })

  it('sin conexión da un error claro después del reintento', async () => {
    let llamadas = 0
    server.use(
      http.get(`${API}/x`, () => {
        llamadas += 1
        return HttpResponse.error()
      }),
    )

    await expect(solicitar('/x')).rejects.toMatchObject({ status: 0, codigo: 'SIN_CONEXION', message: MENSAJES.SIN_CONEXION })
    expect(llamadas).toBe(2)
  })

  it('avisa "despertando" mientras una petición tarda y lo quita al responder', async () => {
    configurarCliente({ lentoMs: 20 })
    server.use(
      http.get(`${API}/lenta`, async () => {
        await delay(120)
        return HttpResponse.json({ ok: true })
      }),
    )

    const promesa = solicitar('/lenta')
    expect(servidorDespertando()).toBe(false)
    await vi.waitFor(() => expect(servidorDespertando()).toBe(true))
    await promesa
    expect(servidorDespertando()).toBe(false)
  })

  it('corta la petición si el servidor no responde a tiempo', async () => {
    configurarCliente({ timeoutMs: 40 })
    server.use(
      http.get(`${API}/colgada`, async () => {
        await delay('infinite')
      }),
    )

    await expect(solicitar('/colgada')).rejects.toMatchObject({ status: 0, codigo: 'TIEMPO_AGOTADO' })
  })
})

describe('sesión del panel', () => {
  it('si la API rechaza el token (401), cierra la sesión y avisa', async () => {
    guardarToken('jwt-vencido')
    const expiro = vi.fn()
    const quitar = alExpirarSesion(expiro)
    server.use(
      http.get(`${API}/admin/dashboard`, () =>
        HttpResponse.json({ error: { codigo: 'TOKEN_INVALIDO', mensaje: 'Token inválido' } }, { status: 401 }),
      ),
    )

    await expect(solicitar('/admin/dashboard', { token: obtenerToken() })).rejects.toMatchObject({ status: 401 })
    expect(obtenerToken()).toBeNull()
    expect(expiro).toHaveBeenCalledOnce()
    quitar()
  })

  it('un 401 del login (credenciales incorrectas) no dispara el cierre de sesión', async () => {
    const expiro = vi.fn()
    const quitar = alExpirarSesion(expiro)
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({ error: { codigo: 'CREDENCIALES_INVALIDAS', mensaje: 'Correo o contraseña incorrectos' } }, { status: 401 }),
      ),
    )

    await expect(solicitar('/auth/login', { metodo: 'POST', cuerpo: {} })).rejects.toMatchObject({
      message: 'Correo o contraseña incorrectos',
    })
    expect(expiro).not.toHaveBeenCalled()
    quitar()
  })
})
