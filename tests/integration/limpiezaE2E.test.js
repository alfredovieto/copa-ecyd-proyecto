const db = require('../../src/config/db')
const storage = require('../../src/config/storage')
const { limpiarDatosE2E } = require('../../scripts/limpiarE2E')
const { limpiar, crearEdicion, crearCategoria, crearInscripcionCompleta } = require('../helpers/datos')

const contar = async (tabla) => Number((await db.consultarUno(`SELECT count(*) AS n FROM ${tabla}`)).n)

let edicion
let categoria

beforeEach(async () => {
  await limpiar()
  edicion = await crearEdicion()
  categoria = await crearCategoria(edicion.id)
})

afterEach(() => jest.restoreAllMocks())

describe('limpieza de datos E2E (npm run e2e:limpiar)', () => {
  test('borra solo los equipos "E2E …" con todo lo suyo, y sus archivos del bucket', async () => {
    const eliminar = jest.spyOn(storage, 'eliminar').mockResolvedValue()
    await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, nombre: 'Halcones Seed' })
    await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, nombre: 'E2E Equipo 1', pago: 'pagado' })

    const resultado = await limpiarDatosE2E()

    expect(resultado).toEqual({ equipos: 1, adultos: 1, archivos: 9 })
    expect(eliminar).toHaveBeenCalledTimes(1)
    expect(eliminar.mock.calls[0][0]).toHaveLength(9)
    // Lo del equipo que no es E2E queda intacto
    expect(await contar('equipos')).toBe(1)
    expect(await contar('inscripciones')).toBe(1)
    expect(await contar('jugadores')).toBe(2)
    expect(await contar('documentos')).toBe(9)
    expect(await contar('adultos')).toBe(1)
    expect(await contar('pagos')).toBe(0)
  })

  test('conserva al responsable que también está en un equipo que no es E2E', async () => {
    jest.spyOn(storage, 'eliminar').mockResolvedValue()
    await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, nombre: 'Halcones Seed' })
    const { id: adultoSeed } = await db.consultarUno('SELECT id FROM adultos LIMIT 1')
    const { id: equipoE2E } = await db.consultarUno(
      `INSERT INTO equipos (edicion_id, categoria_id, nombre, institucion, ciudad)
       VALUES ($1, $2, 'E2E Compartido', 'Colegio', 'Mérida') RETURNING id`,
      [edicion.id, categoria.id],
    )
    await db.consultar(`INSERT INTO miembros_equipo (equipo_id, adulto_id, rol) VALUES ($1, $2, 'responsable')`, [
      equipoE2E,
      adultoSeed,
    ])

    const resultado = await limpiarDatosE2E()

    expect(resultado).toEqual({ equipos: 1, adultos: 0, archivos: 0 })
    expect(await contar('adultos')).toBe(1)
    expect(await contar('documentos')).toBe(9)
  })

  test('sin equipos E2E no borra nada', async () => {
    const eliminar = jest.spyOn(storage, 'eliminar').mockResolvedValue()
    await crearInscripcionCompleta({ edicionId: edicion.id, categoriaId: categoria.id, nombre: 'Halcones Seed' })

    expect(await limpiarDatosE2E()).toEqual({ equipos: 0, adultos: 0, archivos: 0 })
    expect(eliminar).not.toHaveBeenCalled()
    expect(await contar('equipos')).toBe(1)
  })

  test('rechaza un prefijo que no empiece con "E2E"', async () => {
    await expect(limpiarDatosE2E({ prefijo: '' })).rejects.toThrow('E2E')
  })
})
