const authService = require('../services/authService')

const login = async (req, res) => {
  const sesion = await authService.iniciarSesion(req.body)
  res.status(200).json(sesion)
}

const yo = (req, res) => {
  res.status(200).json({ usuario: req.usuario })
}

module.exports = { login, yo }
