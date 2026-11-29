const jugadorService = require('../services/jugadorService')

const agregar = async (req, res) => {
  const jugador = await jugadorService.agregarJugador(req.inscripcion.id, req.body)
  res.status(201).json({ jugador })
}

const editar = async (req, res) => {
  const jugador = await jugadorService.editarJugador(req.inscripcion.id, req.params.jugadorId, req.body)
  res.status(200).json({ jugador })
}

const eliminar = async (req, res) => {
  await jugadorService.eliminarJugador(req.inscripcion.id, req.params.jugadorId)
  res.status(204).end()
}

module.exports = { agregar, editar, eliminar }
