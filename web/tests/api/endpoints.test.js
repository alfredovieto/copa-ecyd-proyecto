// @vitest-environment node
// Pruebas del cliente HTTP con el fetch y FormData nativos de Node: jsdom no puede mandar
// archivos por multipart en Node 24 (en el navegador real no existe ese problema).
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { API, server } from '../msw/servidor'
import * as api from '../../src/api/endpoints'
import { guardarInscripcionActual, guardarToken, olvidarInscripcionActual } from '../../src/api/sesion'

describe('endpoints del responsable', () => {
  it('usan el id y el código de acceso guardados en la pestaña', async () => {
    guardarInscripcionActual({ id: 'insc-1', codigo: 'cod-secreto' })
    let codigo
    server.use(
      http.get(`${API}/inscripciones/insc-1`, ({ request }) => {
        codigo = request.headers.get('x-codigo-acceso')
        return HttpResponse.json({ inscripcion: { id: 'insc-1', estado: 'borrador' } })
      }),
    )

    await expect(api.obtenerMiInscripcion()).resolves.toEqual({ id: 'insc-1', estado: 'borrador' })
    expect(codigo).toBe('cod-secreto')
  })

  it('sin una inscripción abierta en la pestaña no llaman a la API', () => {
    olvidarInscripcionActual()
    expect(() => api.obtenerMiInscripcion()).toThrow('No hay una inscripción abierta en esta pestaña')
  })

  it('suben el documento de un jugador con su tipo', async () => {
    guardarInscripcionActual({ id: 'insc-1', codigo: 'cod' })
    let tipo
    server.use(
      http.post(`${API}/inscripciones/insc-1/jugadores/jug-9/documentos`, async ({ request }) => {
        tipo = (await request.formData()).get('tipo')
        return HttpResponse.json({ documento: { id: 'doc-1', tipo } }, { status: 201 })
      }),
    )

    const archivo = new File(['%PDF'], 'acta.pdf', { type: 'application/pdf' })
    await expect(api.subirDocumentoJugador('jug-9', 'acta_nacimiento', archivo)).resolves.toEqual({
      id: 'doc-1',
      tipo: 'acta_nacimiento',
    })
    expect(tipo).toBe('acta_nacimiento')
  })
})

describe('endpoints del panel', () => {
  it('mandan el JWT guardado y los filtros de la lista', async () => {
    guardarToken('jwt-panel')
    let recibido
    server.use(
      http.get(`${API}/admin/inscripciones`, ({ request }) => {
        const url = new URL(request.url)
        recibido = { auth: request.headers.get('authorization'), estado: url.searchParams.get('estado') }
        return HttpResponse.json({ total: 0, inscripciones: [] })
      }),
    )

    await expect(api.listarInscripciones({ estado: 'enviada' })).resolves.toEqual({ total: 0, inscripciones: [] })
    expect(recibido).toEqual({ auth: 'Bearer jwt-panel', estado: 'enviada' })
  })

  it('el login no manda token y devuelve el token y el usuario', async () => {
    let auth = 'sin revisar'
    server.use(
      http.post(`${API}/auth/login`, ({ request }) => {
        auth = request.headers.get('authorization')
        return HttpResponse.json({ token: 't', usuario: { rol: 'registro' } })
      }),
    )

    await expect(api.iniciarSesion('registro@demo.local', 'x')).resolves.toMatchObject({ token: 't' })
    expect(auth).toBeNull()
  })
})
