// Convierte CORS_ORIGIN ("*" o una lista separada por comas) en la opción `origin` de cors.
// Tolera espacios y comas sobrantes: "https://a.app, http://localhost:5173," → dos orígenes.
function origenesPermitidos(valor = '*') {
  const origenes = valor
    .split(',')
    .map((origen) => origen.trim().replace(/\/+$/, ''))
    .filter(Boolean)

  if (origenes.length === 0 || origenes.includes('*')) return '*'
  return origenes
}

module.exports = { origenesPermitidos }
