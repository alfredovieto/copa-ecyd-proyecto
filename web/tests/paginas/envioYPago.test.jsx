import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { API, server } from '../msw/servidor'
import { renderEnRuta } from '../utils'
import { apiInscripcionConEstado, JUGADOR_DEMO } from '../msw/apiInscripcion'

let api

function abrir(preparar = () => {}, cambios) {
  api = apiInscripcionConEstado(cambios)
  preparar(api)
  renderEnRuta('/mi-inscripcion')
  return screen.findByRole('heading', { level: 1, name: 'Halcones Demo' })
}

const estadoActual = () => screen.getByRole('region', { name: 'Estado de tu inscripción' })

describe('Inscripción III: lo que falta', () => {
  it('muestra cada pendiente en lenguaje claro y con un enlace a donde se corrige', async () => {
    const usuario = userEvent.setup()
    await abrir((a) => {
      const j = a.agregarJugadorDirecto(JUGADOR_DEMO)
      a.registrarDocumento(j.id, 'acta_nacimiento')
    })

    const lista = screen.getByRole('region', { name: /Lo que falta para enviarla/ })
    expect(within(lista).getByRole('heading')).toHaveTextContent('Lo que falta para enviarla (3)')
    expect(within(lista).getByText('Se necesitan al menos 2 jugadores (hay 1)')).toBeInTheDocument()
    expect(within(lista).getByRole('link', { name: 'Documentos de Ana Pérez Demo: falta CURP, Fotografía, Carta responsiva' })).toBeInTheDocument()

    // El enlace lleva al jugador para que lo complete
    await usuario.click(within(lista).getByRole('link', { name: /Documentos de Ana Pérez Demo/ }))
    expect(screen.getByRole('heading', { level: 3, name: /Ana Pérez Demo/ })).toHaveFocus()
  })

  it('aceptar el reglamento no cuenta como pendiente: se hace al enviar', async () => {
    await abrir((a) => a.completar())
    expect(screen.getByRole('heading', { name: 'Todo listo para enviar' })).toBeInTheDocument()
    expect(screen.queryByText(/Falta aceptar el reglamento/)).not.toBeInTheDocument()
  })

  it('mientras falte algo, el envío está bloqueado', async () => {
    await abrir()
    const envio = screen.getByRole('region', { name: 'Enviar la inscripción' })
    expect(within(envio).getByRole('button', { name: 'Enviar inscripción' })).toBeDisabled()
    expect(within(envio).getByText(/Completa lo que falta \(\d+ pendientes\)/)).toBeInTheDocument()
  })
})

describe('Inscripción III: envío', () => {
  it('pide aceptar el reglamento y, al enviar, queda "Enviada" con el pago pendiente', async () => {
    const usuario = userEvent.setup()
    await abrir((a) => a.completar())
    const envio = screen.getByRole('region', { name: 'Enviar la inscripción' })

    await usuario.click(within(envio).getByRole('button', { name: 'Enviar inscripción' }))
    expect(within(envio).getByRole('alert')).toHaveTextContent('Para enviar necesitas aceptar el reglamento.')
    expect(api.peticiones.filter((p) => p.ruta === 'enviar')).toHaveLength(0)

    await usuario.click(within(envio).getByRole('checkbox', { name: /Leí y acepto el reglamento/ }))
    await usuario.click(within(envio).getByRole('button', { name: 'Enviar inscripción' }))

    expect(await screen.findByText('Recibimos tu inscripción. El comité la revisará pronto.')).toBeInTheDocument()
    expect(within(estadoActual()).getByText('Enviada')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Estado de tu inscripción' })).toHaveFocus()
    expect(within(estadoActual()).getByText('Pago pendiente')).toBeInTheDocument()
    expect(api.peticiones.find((p) => p.ruta === 'enviar').cuerpo).toEqual({
      aceptaReglamento: true,
      versionReglamento: 'reglamento-2027-v1',
    })
    // Ya enviada: sin botones de edición ni de envío
    expect(screen.queryByRole('region', { name: 'Enviar la inscripción' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar jugador' })).not.toBeInTheDocument()
  })

  it('no permite el doble envío', async () => {
    const usuario = userEvent.setup()
    await abrir((a) => a.completar())
    let llamadas = 0
    server.use(
      http.post(`${API}/inscripciones/${api.inscripcion.id}/enviar`, async () => {
        llamadas += 1
        await delay(80)
        return HttpResponse.json({ error: { codigo: 'X', mensaje: 'Error de prueba' } }, { status: 409 })
      }),
    )
    const envio = screen.getByRole('region', { name: 'Enviar la inscripción' })
    await usuario.click(within(envio).getByRole('checkbox'))
    await usuario.click(within(envio).getByRole('button', { name: 'Enviar inscripción' }))
    await usuario.click(within(envio).getByRole('button', { name: 'Enviando…' }))

    expect(await within(envio).findByText('Error de prueba')).toBeInTheDocument()
    expect(llamadas).toBe(1)
  })

  it('si la API dice que falta algo (422), lo lista', async () => {
    const usuario = userEvent.setup()
    await abrir((a) => a.completar())
    server.use(
      http.post(`${API}/inscripciones/${api.inscripcion.id}/enviar`, () =>
        HttpResponse.json(
          {
            error: {
              codigo: 'INSCRIPCION_INCOMPLETA',
              mensaje: 'A la inscripción todavía le faltan datos',
              detalles: [{ codigo: 'IDENTIFICACION_DT_FALTANTE', mensaje: 'Falta la identificación oficial del DT' }],
            },
          },
          { status: 422 },
        ),
      ),
    )
    const envio = screen.getByRole('region', { name: 'Enviar la inscripción' })
    await usuario.click(within(envio).getByRole('checkbox'))
    await usuario.click(within(envio).getByRole('button', { name: 'Enviar inscripción' }))

    const alerta = await within(envio).findByRole('alert')
    expect(alerta).toHaveTextContent('A la inscripción todavía le faltan datos')
    expect(alerta).toHaveTextContent('Identificación oficial del director técnico')
  })

  it('con cambios solicitados muestra el mensaje del comité y permite volver a enviar', async () => {
    const usuario = userEvent.setup()
    await abrir(
      (a) => {
        a.completar()
        a.inscripcion.pago = { id: 'p', montoCentavos: 150000, moneda: 'MXN', estado: 'pagado', pagadoEn: new Date().toISOString() }
      },
      { estado: 'cambios_solicitados', motivoDecision: 'La foto de Jugador 1 está borrosa' },
    )

    expect(within(estadoActual()).getByText('Cambios solicitados')).toBeInTheDocument()
    expect(within(estadoActual()).getByText(/La foto de Jugador 1 está borrosa/)).toBeInTheDocument()
    // Se puede editar y reenviar
    expect(screen.getByRole('button', { name: 'Agregar jugador' })).toBeInTheDocument()
    const envio = screen.getByRole('region', { name: 'Volver a enviar la inscripción' })
    await usuario.click(within(envio).getByRole('checkbox'))
    await usuario.click(within(envio).getByRole('button', { name: 'Volver a enviar' }))

    expect(await screen.findByText('Recibimos tu inscripción. El comité la revisará pronto.')).toBeInTheDocument()
  })
})

describe('Inscripción III: pago simulado y estado', () => {
  it('paga y el pago queda separado del estado de la inscripción (pagar no es aprobar)', async () => {
    const usuario = userEvent.setup()
    await abrir((a) => {
      a.completar()
      a.inscripcion.estado = 'enviada'
      a.inscripcion.pago = { id: 'p', montoCentavos: 150000, moneda: 'MXN', estado: 'pendiente', pagadoEn: null }
    })
    const pago = screen.getByRole('region', { name: 'Pago de inscripción' })
    expect(within(pago).getByText('$1,500')).toBeInTheDocument()
    expect(within(pago).getByText(/Pago simulado/)).toBeInTheDocument()

    await usuario.click(within(pago).getByRole('button', { name: 'Pagar (simulado)' }))

    expect(await within(pago).findByText(/Pago recibido:/)).toBeInTheDocument()
    expect(within(estadoActual()).getByText('Pagado')).toBeInTheDocument()
    expect(within(estadoActual()).getByText('Enviada')).toBeInTheDocument()
    expect(within(pago).queryByRole('button', { name: 'Pagar (simulado)' })).not.toBeInTheDocument()
  })

  it('en borrador el pago aún no existe y se indica cuándo se habilita', async () => {
    await abrir()
    expect(within(estadoActual()).getByText('Se habilita al enviar ($1,500)')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Pago de inscripción' })).not.toBeInTheDocument()
  })

  it('aprobada: lo celebra y ya no se puede editar ni enviar', async () => {
    await abrir(
      (a) => {
        a.completar()
        a.inscripcion.pago = { id: 'p', montoCentavos: 150000, moneda: 'MXN', estado: 'pagado', pagadoEn: new Date().toISOString() }
      },
      { estado: 'aprobada' },
    )
    expect(within(estadoActual()).getByText('¡Tu equipo quedó inscrito en la copa!')).toBeInTheDocument()
    expect(within(estadoActual()).getByText('Aprobada')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /enviar la inscripción/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar a Jugador 1 Pérez Demo' })).not.toBeInTheDocument()
  })
})
