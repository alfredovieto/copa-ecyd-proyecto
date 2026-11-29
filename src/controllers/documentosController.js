const documentoService = require('../services/documentoService')

const subirDeJugador = async (req, res) => {
  const documento = await documentoService.subirDocumentoJugador(
    req.inscripcion.id,
    req.params.jugadorId,
    req.body.tipo,
    req.file,
  )
  res.status(201).json({ documento })
}

const subirDeDt = async (req, res) => {
  const documento = await documentoService.subirIdentificacionDt(req.inscripcion.id, req.file)
  res.status(201).json({ documento })
}

const urlFirmada = async (req, res) => {
  res.status(200).json(await documentoService.obtenerUrlDocumento(req.params.id, req.usuario))
}

module.exports = { subirDeJugador, subirDeDt, urlFirmada }
