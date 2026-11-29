const inscripcionService = require('../services/inscripcionService')
const edicionService = require('../services/edicionService')

const edicionActiva = async (req, res) => {
  res.status(200).json({ edicion: await edicionService.obtenerEdicionActiva() })
}

const crear = async (req, res) => {
  const { inscripcion, codigoAcceso } = await inscripcionService.crearInscripcion(req.body)
  res.status(201).json({
    inscripcion,
    codigoAcceso,
    aviso: 'Guarda este código: es la única forma de entrar a tu inscripción y no se volverá a mostrar.',
  })
}

const detalle = async (req, res) => {
  res.status(200).json({ inscripcion: await inscripcionService.obtenerDetalle(req.inscripcion.id) })
}

module.exports = { edicionActiva, crear, detalle }
