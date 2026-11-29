const crypto = require('node:crypto')

/**
 * BR-ACC-02: código de acceso del responsable. Aleatorio (32 bytes), no adivinable.
 * Solo se guarda su hash; el código en claro se muestra una sola vez.
 */
const generarCodigoAcceso = () => crypto.randomBytes(32).toString('base64url')

const hashCodigoAcceso = (codigo) => crypto.createHash('sha256').update(String(codigo)).digest('hex')

module.exports = { generarCodigoAcceso, hashCodigoAcceso }
