const { detectarTipo } = require('../../src/utils/tipoArchivo')

describe('detectarTipo (BR-DOC-02: por contenido, no por extensión)', () => {
  test('reconoce un PDF por su firma %PDF', () => {
    expect(detectarTipo(Buffer.from('%PDF-1.7 ...'))).toEqual({ mimeType: 'application/pdf', extension: 'pdf' })
  })

  test('reconoce un PNG', () => {
    expect(detectarTipo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toEqual({
      mimeType: 'image/png',
      extension: 'png',
    })
  })

  test('reconoce un JPG', () => {
    expect(detectarTipo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toEqual({ mimeType: 'image/jpeg', extension: 'jpg' })
  })

  test('rechaza cualquier otra cosa (texto, ejecutables, archivos vacíos)', () => {
    expect(detectarTipo(Buffer.from('hola mundo'))).toBeNull()
    expect(detectarTipo(Buffer.from('MZ\x90\x00'))).toBeNull()
    expect(detectarTipo(Buffer.alloc(0))).toBeNull()
  })
})
