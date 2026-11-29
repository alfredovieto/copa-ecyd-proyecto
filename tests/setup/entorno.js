/**
 * Las pruebas siempre corren con NODE_ENV=test, aunque la terminal traiga otro valor
 * (por ejemplo, una extensión de VS Code que carga el .env con NODE_ENV=development).
 * Se ejecuta antes de cargar cualquier módulo de la prueba, así que src/config/env.js
 * ya lo lee como "test".
 */
process.env.NODE_ENV = 'test'
