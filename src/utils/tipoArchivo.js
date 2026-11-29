/**
 * BR-DOC-02: el tipo de archivo se determina por su contenido (primeros bytes),
 * no por la extensión ni por lo que diga el navegador.
 */
const FIRMAS = [
  { mimeType: 'application/pdf', extension: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mimeType: 'image/png', extension: 'png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mimeType: 'image/jpeg', extension: 'jpg', bytes: [0xff, 0xd8, 0xff] },
]

/** Devuelve { mimeType, extension } o null si no es PDF, PNG ni JPG. */
const detectarTipo = (buffer) => {
  if (!buffer || buffer.length < 4) return null
  const firma = FIRMAS.find(({ bytes }) => bytes.every((b, i) => buffer[i] === b))
  return firma ? { mimeType: firma.mimeType, extension: firma.extension } : null
}

module.exports = { detectarTipo }
