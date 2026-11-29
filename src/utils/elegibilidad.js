const AppError = require('./AppError')

/**
 * Reglas de elegibilidad de un jugador frente a su categoría.
 *  - BR-PLAYER-02: el año de nacimiento debe estar dentro del rango de la categoría.
 *  - BR-PLAYER-10: la fecha codificada en la CURP (posiciones 5–10, AAMMDD) debe coincidir
 *    con la fecha de nacimiento capturada.
 * Lanza AppError(422) con el primer problema encontrado.
 */
const verificarElegibilidad = ({ fechaNacimiento, curp }, categoria) => {
  const [anio, mes, dia] = fechaNacimiento.split('-')

  if (curp.slice(4, 10) !== `${anio.slice(2)}${mes}${dia}`) {
    throw new AppError(422, 'CURP_NO_COINCIDE', 'La fecha de la CURP no coincide con la fecha de nacimiento')
  }

  const anioNacimiento = Number(anio)
  if (anioNacimiento < categoria.anioNacimientoDesde || anioNacimiento > categoria.anioNacimientoHasta) {
    throw new AppError(
      422,
      'EDAD_FUERA_DE_CATEGORIA',
      `La categoría ${categoria.nombre} admite nacidos entre ${categoria.anioNacimientoDesde} y ${categoria.anioNacimientoHasta}`,
    )
  }
}

module.exports = { verificarElegibilidad }
