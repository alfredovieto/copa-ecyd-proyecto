import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderEnRuta } from '../utils'
import { apiInscripcionConEstado, JUGADOR_DEMO } from '../msw/apiInscripcion'

// La subida real (multipart) se prueba en tests/api/endpoints.test.js con el fetch de Node.
// Aquí se simulan las dos funciones de subida para probar la pantalla.
const subidas = vi.hoisted(() => ({ api: null, llamadas: [] }))
vi.mock('../../src/api/endpoints', async (original) => ({
  ...(await original()),
  subirDocumentoJugador: vi.fn(async (jugadorId, tipo, archivo) => {
    subidas.llamadas.push({ jugadorId, tipo, nombre: archivo.name })
    return subidas.api.registrarDocumento(jugadorId, tipo)
  }),
  subirIdentificacionDt: vi.fn(async (archivo) => {
    subidas.llamadas.push({ dt: true, nombre: archivo.name })
    return subidas.api.registrarDocumento(null, 'identificacion_oficial')
  }),
}))

const pdf = (nombre = 'acta.pdf', bytes = 2048) => new File([new Uint8Array(bytes)], nombre, { type: 'application/pdf' })
const png = (nombre = 'foto.png') => new File([new Uint8Array(1024)], nombre, { type: 'image/png' })

let api
beforeEach(() => {
  subidas.llamadas = []
})

function abrir(cambios) {
  api = apiInscripcionConEstado(cambios)
  subidas.api = api
  renderEnRuta('/mi-inscripcion')
  return screen.findByRole('heading', { level: 1, name: 'Halcones Demo' })
}

async function llenarJugador(usuario, datos = JUGADOR_DEMO) {
  const form = screen.getByRole('form', { name: 'Agregar jugador' })
  await usuario.type(within(form).getByLabelText(/Nombre\(s\)/), datos.nombres)
  await usuario.type(within(form).getByLabelText(/Apellidos/), datos.apellidos)
  await usuario.type(within(form).getByLabelText(/Fecha de nacimiento/), datos.fechaNacimiento)
  await usuario.type(within(form).getByLabelText(/^CURP/), datos.curp.toLowerCase())
  await usuario.type(within(form).getByLabelText(/Padre, madre o tutor/), datos.nombreTutor)
  await usuario.type(within(form).getByLabelText(/Teléfono del tutor/), datos.telefonoTutor)
  return form
}

describe('Inscripción II: jugadores', () => {
  it('agrega un jugador y aparece con sus 4 documentos pendientes de subir', async () => {
    const usuario = userEvent.setup()
    await abrir()
    expect(screen.getByText('0 de 12 · mínimo 2')).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Agregar jugador' }))
    const form = await llenarJugador(usuario)
    await usuario.type(within(form).getByLabelText(/Número de camiseta/), '7')
    await usuario.click(within(form).getByRole('button', { name: 'Agregar jugador' }))

    const tarjeta = (await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })).closest('article')
    expect(within(tarjeta).getByText(/#7/)).toBeInTheDocument()
    expect(within(tarjeta).getAllByText('Falta subirlo')).toHaveLength(4)
    expect(screen.getByText('1 de 12 · mínimo 2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Documentos de Ana Pérez Demo: falta Acta de nacimiento, CURP, Fotografía, Carta responsiva/ })).toBeInTheDocument()
    // La CURP se manda en mayúsculas y la camiseta como número
    expect(api.peticiones[0].cuerpo).toMatchObject({ curp: 'DEMO150314MYNRRN01', numeroCamiseta: 7, fechaNacimiento: '2015-03-14' })
  })

  it('detecta antes de enviar que la CURP no coincide con la fecha de nacimiento', async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.click(screen.getByRole('button', { name: 'Agregar jugador' }))
    const form = await llenarJugador(usuario, { ...JUGADOR_DEMO, curp: 'DEMO150315MYNRRN01' })
    await usuario.click(within(form).getByRole('button', { name: 'Agregar jugador' }))

    const curp = within(form).getByLabelText(/^CURP/)
    expect(curp).toHaveAttribute('aria-invalid', 'true')
    expect(curp).toHaveFocus()
    expect(within(form).getByText('La fecha de la CURP no coincide con la fecha de nacimiento')).toBeInTheDocument()
    expect(api.peticiones).toHaveLength(0)
  })

  it('avisa si el año de nacimiento no entra en la categoría', async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.click(screen.getByRole('button', { name: 'Agregar jugador' }))
    const form = await llenarJugador(usuario, { ...JUGADOR_DEMO, fechaNacimiento: '2012-03-14', curp: 'DEMO120314MYNRRN01' })
    await usuario.click(within(form).getByRole('button', { name: 'Agregar jugador' }))

    expect(within(form).getByText('La categoría Sub-12 Varonil admite nacidos entre 2015 y 2016')).toBeInTheDocument()
    expect(api.peticiones).toHaveLength(0)
  })

  it('muestra en el campo CURP el error de CURP duplicada que manda la API', async () => {
    const usuario = userEvent.setup()
    await abrir()
    api.agregarJugadorDirecto({ ...JUGADOR_DEMO, nombres: 'Otra' })
    await usuario.click(screen.getByRole('button', { name: 'Agregar jugador' }))
    const form = await llenarJugador(usuario)
    await usuario.click(within(form).getByRole('button', { name: 'Agregar jugador' }))

    expect(await within(form).findByText('Esa CURP ya está registrada en otro equipo de esta edición')).toBeInTheDocument()
    expect(within(form).getByLabelText(/^CURP/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('edita a un jugador', async () => {
    const usuario = userEvent.setup()
    api = apiInscripcionConEstado()
    subidas.api = api
    const jugador = api.agregarJugadorDirecto(JUGADOR_DEMO)
    renderEnRuta('/mi-inscripcion')
    await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })

    await usuario.click(screen.getByRole('button', { name: 'Editar a Ana Pérez Demo' }))
    const form = screen.getByRole('form', { name: 'Editar a Ana Pérez Demo' })
    const nombres = within(form).getByLabelText(/Nombre\(s\)/)
    await usuario.clear(nombres)
    await usuario.type(nombres, 'Ana Lucía')
    await usuario.click(within(form).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('heading', { level: 3, name: /Ana Lucía Pérez Demo/ })).toBeInTheDocument()
    expect(api.peticiones.at(-1)).toMatchObject({ metodo: 'PUT', jugadorId: jugador.id, cuerpo: { nombres: 'Ana Lucía' } })
  })

  it('pide confirmación antes de eliminar y permite cancelar', async () => {
    const usuario = userEvent.setup()
    api = apiInscripcionConEstado()
    subidas.api = api
    api.agregarJugadorDirecto(JUGADOR_DEMO)
    renderEnRuta('/mi-inscripcion')
    await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })

    await usuario.click(screen.getByRole('button', { name: 'Eliminar a Ana Pérez Demo' }))
    const confirmar = screen.getByRole('alertdialog', { name: 'Confirmar eliminación de Ana Pérez Demo' })
    await usuario.click(within(confirmar).getByRole('button', { name: 'Cancelar' }))
    expect(api.peticiones).toHaveLength(0)

    await usuario.click(screen.getByRole('button', { name: 'Eliminar a Ana Pérez Demo' }))
    await usuario.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByText('Todavía no hay jugadores. Agrega al primero para empezar.')).toBeInTheDocument()
    expect(api.peticiones).toEqual([{ metodo: 'DELETE', jugadorId: 'jug-1' }])
  })

  it('al llegar al máximo de la categoría ya no ofrece agregar', async () => {
    api = apiInscripcionConEstado()
    subidas.api = api
    const categoria = api.inscripcion.categoria
    for (let i = 0; i < categoria.maxJugadores; i += 1) api.agregarJugadorDirecto({ ...JUGADOR_DEMO, curp: `C${i}` })
    renderEnRuta('/mi-inscripcion')

    expect(await screen.findByText('Llegaste al máximo de 12 jugadores de la categoría.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar jugador' })).not.toBeInTheDocument()
  })
})

describe('Inscripción II: documentos', () => {
  async function conJugador() {
    api = apiInscripcionConEstado()
    subidas.api = api
    const jugador = api.agregarJugadorDirecto(JUGADOR_DEMO)
    renderEnRuta('/mi-inscripcion')
    const tarjeta = (await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })).closest('article')
    return { jugador, tarjeta }
  }

  it('indica formatos y peso antes de elegir el archivo', async () => {
    const { tarjeta } = await conJugador()
    const acta = within(tarjeta).getByLabelText('Subir acta de nacimiento de Ana Pérez Demo')
    expect(acta).toHaveAccessibleDescription('PDF, JPG o PNG · máximo 10 MB')
    expect(acta).toHaveAttribute('accept', 'application/pdf,image/jpeg,image/png')
    expect(within(tarjeta).getByLabelText('Subir fotografía de Ana Pérez Demo')).toHaveAccessibleDescription(
      'JPG o PNG · máximo 10 MB',
    )
  })

  it('sube un documento y queda en revisión', async () => {
    const usuario = userEvent.setup()
    const { jugador, tarjeta } = await conJugador()

    await usuario.upload(within(tarjeta).getByLabelText('Subir acta de nacimiento de Ana Pérez Demo'), pdf())

    expect(await within(tarjeta).findByText('En revisión')).toBeInTheDocument()
    expect(within(tarjeta).getAllByText('Falta subirlo')).toHaveLength(3)
    expect(within(tarjeta).getByLabelText('Reemplazar acta de nacimiento de Ana Pérez Demo')).toBeInTheDocument()
    expect(subidas.llamadas).toEqual([{ jugadorId: jugador.id, tipo: 'acta_nacimiento', nombre: 'acta.pdf' }])
  })

  it('rechaza en el navegador un archivo de más de 10 MB sin subirlo', async () => {
    const usuario = userEvent.setup()
    const { tarjeta } = await conJugador()

    await usuario.upload(within(tarjeta).getByLabelText('Subir curp de Ana Pérez Demo'), pdf('curp.pdf', 10 * 1024 * 1024 + 1))

    expect(within(tarjeta).getByRole('alert')).toHaveTextContent('El archivo excede el máximo de 10 MB')
    expect(subidas.llamadas).toHaveLength(0)
  })

  it('no acepta un PDF como fotografía', async () => {
    const usuario = userEvent.setup({ applyAccept: false })
    const { tarjeta } = await conJugador()

    await usuario.upload(within(tarjeta).getByLabelText('Subir fotografía de Ana Pérez Demo'), pdf('foto.pdf'))

    expect(within(tarjeta).getByRole('alert')).toHaveTextContent('La foto debe ser una imagen JPG o PNG')
    expect(subidas.llamadas).toHaveLength(0)
  })

  it('un documento rechazado muestra el motivo y permite reemplazarlo', async () => {
    const usuario = userEvent.setup()
    api = apiInscripcionConEstado()
    subidas.api = api
    const jugador = api.agregarJugadorDirecto(JUGADOR_DEMO)
    jugador.documentos = [
      { id: 'd1', tipo: 'foto', estado: 'rechazado', motivoRechazo: 'foto_no_valida', comentarioRechazo: 'Tiene lentes oscuros' },
    ]
    renderEnRuta('/mi-inscripcion')
    const tarjeta = (await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })).closest('article')

    expect(within(tarjeta).getByText('Rechazado')).toBeInTheDocument()
    expect(within(tarjeta).getByText(/Motivo: La foto no es válida — Tiene lentes oscuros/)).toBeInTheDocument()

    await usuario.upload(within(tarjeta).getByLabelText('Reemplazar fotografía de Ana Pérez Demo'), png())
    expect(await within(tarjeta).findByText('En revisión')).toBeInTheDocument()
    expect(within(tarjeta).queryByText('Rechazado')).not.toBeInTheDocument()
  })

  it('sube la identificación oficial del DT', async () => {
    const usuario = userEvent.setup()
    await abrir()
    expect(screen.getByRole('link', { name: 'Identificación oficial del director técnico' })).toBeInTheDocument()

    await usuario.upload(screen.getByLabelText('Subir identificación oficial del dt de Responsable Demo'), pdf('ine.pdf'))

    expect(await screen.findByText(/Identificación oficial del DT subido/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Identificación oficial del director técnico' })).not.toBeInTheDocument()
    expect(subidas.llamadas).toEqual([{ dt: true, nombre: 'ine.pdf' }])
  })

  it('con la inscripción ya enviada solo se consulta: sin botones de edición ni de subida', async () => {
    api = apiInscripcionConEstado({ estado: 'enviada' })
    subidas.api = api
    api.agregarJugadorDirecto(JUGADOR_DEMO)
    renderEnRuta('/mi-inscripcion')
    await screen.findByRole('heading', { level: 3, name: /Ana Pérez Demo/ })

    expect(screen.getByText(/ya no editarla/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar a/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar jugador' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Subir acta de nacimiento/)).not.toBeInTheDocument()
  })
})
