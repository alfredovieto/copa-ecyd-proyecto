const { evaluarCompletitud } = require('../../src/services/completitud')

const categoria = { minJugadores: 2, maxJugadores: 3 }
const docsCompletos = ['acta_nacimiento', 'curp', 'foto', 'responsiva'].map((tipo) => ({ tipo }))
const jugador = (id, documentos = docsCompletos) => ({ id, nombres: 'J', apellidos: String(id), documentos })

describe('evaluarCompletitud (PROYECTO.md §5.1)', () => {
  test('inscripción completa → sin pendientes', () => {
    const pendientes = evaluarCompletitud({
      categoria,
      jugadores: [jugador(1), jugador(2)],
      documentoDt: { tipo: 'identificacion_oficial' },
      aceptaReglamento: true,
    })

    expect(pendientes).toEqual([])
  })

  test('BR-TEAM-04 menos jugadores que el mínimo', () => {
    const pendientes = evaluarCompletitud({ categoria, jugadores: [jugador(1)], documentoDt: {}, aceptaReglamento: true })

    expect(pendientes.map((p) => p.codigo)).toEqual(['JUGADORES_INSUFICIENTES'])
  })

  test('BR-TEAM-04 más jugadores que el máximo', () => {
    const pendientes = evaluarCompletitud({
      categoria,
      jugadores: [1, 2, 3, 4].map((i) => jugador(i)),
      documentoDt: {},
      aceptaReglamento: true,
    })

    expect(pendientes.map((p) => p.codigo)).toEqual(['JUGADORES_EXCEDIDOS'])
  })

  test('BR-PLAYER-04 indica qué documentos le faltan a cada jugador', () => {
    const pendientes = evaluarCompletitud({
      categoria,
      jugadores: [jugador(1), jugador(2, [{ tipo: 'curp' }])],
      documentoDt: {},
      aceptaReglamento: true,
    })

    expect(pendientes).toHaveLength(1)
    expect(pendientes[0]).toMatchObject({
      codigo: 'DOCUMENTOS_JUGADOR_FALTANTES',
      jugadorId: 2,
      faltantes: ['acta_nacimiento', 'foto', 'responsiva'],
    })
  })

  test('BR-DOC-07 y reglamento: falta identificación del DT y aceptación', () => {
    const pendientes = evaluarCompletitud({
      categoria,
      jugadores: [jugador(1), jugador(2)],
      documentoDt: null,
      aceptaReglamento: false,
    })

    expect(pendientes.map((p) => p.codigo)).toEqual(['IDENTIFICACION_DT_FALTANTE', 'REGLAMENTO_NO_ACEPTADO'])
  })
})
