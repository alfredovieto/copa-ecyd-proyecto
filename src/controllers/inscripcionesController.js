const inscripcionService = require('../services/inscripcionService')
const edicionService = require('../services/edicionService')
const pagoService = require('../services/pagoService')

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

const acceder = async (req, res) => {
  res.status(200).json({ inscripcion: await inscripcionService.buscarPorCodigo(req.body.codigo) })
}

const detalle = async (req, res) => {
  res.status(200).json({ inscripcion: await inscripcionService.obtenerDetalle(req.inscripcion.id) })
}

const enviar = async (req, res) => {
  res.status(200).json({ inscripcion: await inscripcionService.enviarInscripcion(req.inscripcion.id, req.body) })
}

const pagar = async (req, res) => {
  const { pago, yaEstabaPagado } = await pagoService.simularPago(req.inscripcion.id)
  res.status(200).json({
    pago,
    mensaje: yaEstabaPagado ? 'El pago ya estaba registrado' : 'Pago simulado registrado',
  })
}

module.exports = { edicionActiva, crear, acceder, detalle, enviar, pagar }
