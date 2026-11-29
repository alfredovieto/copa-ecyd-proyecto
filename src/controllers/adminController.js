const revisionService = require('../services/revisionService')
const AppError = require('../utils/AppError')
const { esquemaFiltros } = require('../validators/admin')

const listar = async (req, res) => {
  const filtros = esquemaFiltros.safeParse(req.query)
  if (!filtros.success) {
    throw new AppError(400, 'FILTRO_INVALIDO', 'Filtro inválido', filtros.error.issues.map((i) => i.message))
  }
  const inscripciones = await revisionService.listarInscripciones(filtros.data)
  res.status(200).json({ total: inscripciones.length, inscripciones })
}

const detalle = async (req, res) => {
  res.status(200).json({ inscripcion: await revisionService.detalleParaPanel(req.params.id, req.usuario) })
}

const transicion = async (req, res) => {
  res.status(200).json({ inscripcion: await revisionService.cambiarEstado(req.params.id, req.body, req.usuario) })
}

const revisarDocumento = async (req, res) => {
  res.status(200).json(await revisionService.revisarDocumento(req.params.id, req.body, req.usuario))
}

module.exports = { listar, detalle, transicion, revisarDocumento }
