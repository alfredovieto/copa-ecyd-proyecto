const multer = require('multer')

const TAMANO_MAXIMO = 10 * 1024 * 1024 // 10 MB (BR-DOC-02)

/**
 * Recibe un solo archivo en el campo `archivo` (multipart/form-data) y lo deja en memoria
 * (req.file.buffer). No se escribe nada en el disco del servidor.
 */
const subirUnArchivo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO, files: 1, fields: 5 },
}).single('archivo')

module.exports = { subirUnArchivo, TAMANO_MAXIMO }
