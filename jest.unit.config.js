/**
 * Solo pruebas unitarias: no necesitan base de datos.
 * Las usa el hook pre-push (npm run test:unit). La suite completa corre en GitHub Actions.
 */
module.exports = {
  testEnvironment: 'node',
  clearMocks: true,
  roots: ['<rootDir>/tests/unit'],
  setupFiles: ['<rootDir>/tests/setup/entorno.js'],
}
