/**
 * Documentos ficticios para la demostración: PDF con la leyenda "FICTICIO" y fotos de silueta.
 * No contienen datos ni imágenes de ninguna persona real. Se generan en memoria, sin dependencias.
 */
const zlib = require('node:zlib')

// ------------------------------------------------------------------------------------- PDF

// Las fuentes estándar de PDF (Helvetica) usan WinAnsi: los acentos se escriben en latin1
const escaparPdf = (texto) => texto.replace(/[\\()]/g, (c) => `\\${c}`)

/** PDF de una página (carta) con un título, varias líneas y la marca de agua "FICTICIO". */
const pdfFicticio = ({ titulo, lineas = [] }) => {
  const contenido = [
    // Marca de agua diagonal en rojo claro
    'q 0.96 0.82 0.80 rg BT /F1 96 Tf 0.7071 0.7071 -0.7071 0.7071 130 230 Tm (FICTICIO) Tj ET Q',
    // Encabezado
    'q 0.66 0.28 0.25 rg 0 742 612 50 re f Q',
    'BT 1 1 1 rg /F1 12 Tf 72 762 Td (COPA ECYD MERIDA 2027 - DOCUMENTO DE DEMOSTRACION) Tj ET',
    `BT 0.13 0.11 0.10 rg /F1 22 Tf 72 690 Td (${escaparPdf(titulo)}) Tj ET`,
    'BT 0.13 0.11 0.10 rg /F1 12 Tf 72 650 Td 18 TL',
    ...lineas.map((linea) => `(${escaparPdf(linea)}) Tj T*`),
    'ET',
    'BT 0.45 0.42 0.40 rg /F1 9 Tf 72 60 Td',
    '(Documento generado automaticamente con datos inventados. No tiene validez oficial.) Tj ET',
  ].join('\n')

  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(contenido, 'latin1')} >>\nstream\n${contenido}\nendstream`,
  ]

  let pdf = '%PDF-1.4\n'
  const posiciones = []
  objetos.forEach((objeto, i) => {
    posiciones.push(Buffer.byteLength(pdf, 'latin1'))
    pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`
  })
  const inicioXref = Buffer.byteLength(pdf, 'latin1')
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`
  pdf += posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

// ------------------------------------------------------------------------------------- PNG

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buffer) => {
  let c = 0xffffffff
  for (const byte of buffer) c = TABLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const bloquePng = (tipo, datos) => {
  const largo = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(cuerpo))
  return Buffer.concat([largo, cuerpo, crc])
}

// Fondos suaves; la silueta siempre es gris oscuro
const FONDOS = [
  [229, 213, 166], [214, 226, 233], [221, 235, 221], [240, 222, 214], [226, 220, 238], [235, 235, 228],
]

/** Foto tipo credencial (240×300) con una silueta genérica. `semilla` varía el color de fondo. */
const fotoFicticia = (semilla = 0) => {
  const ancho = 240
  const alto = 300
  const fondo = FONDOS[Math.abs(semilla) % FONDOS.length]
  const silueta = [96, 88, 84]
  const filas = []
  for (let y = 0; y < alto; y++) {
    const fila = Buffer.alloc(1 + ancho * 3) // byte 0: filtro "ninguno"
    for (let x = 0; x < ancho; x++) {
      const cabeza = (x - 120) ** 2 + (y - 118) ** 2 <= 52 ** 2
      const hombros = ((x - 120) / 104) ** 2 + ((y - 305) / 112) ** 2 <= 1
      const color = cabeza || hombros ? silueta : fondo
      fila[1 + x * 3] = color[0]
      fila[2 + x * 3] = color[1]
      fila[3 + x * 3] = color[2]
    }
    filas.push(fila)
  }
  const encabezado = Buffer.alloc(13)
  encabezado.writeUInt32BE(ancho, 0)
  encabezado.writeUInt32BE(alto, 4)
  encabezado.set([8, 2, 0, 0, 0], 8) // 8 bits por canal, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloquePng('IHDR', encabezado),
    bloquePng('IDAT', zlib.deflateSync(Buffer.concat(filas))),
    bloquePng('IEND', Buffer.alloc(0)),
  ])
}

module.exports = { pdfFicticio, fotoFicticia }
