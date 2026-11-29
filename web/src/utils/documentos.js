// Tipos de documento, formatos aceptados y motivos de rechazo (BR-DOC, mismos valores que la API).

export const DOCUMENTOS_JUGADOR = [
  { tipo: 'acta_nacimiento', nombre: 'Acta de nacimiento' },
  { tipo: 'curp', nombre: 'CURP' },
  { tipo: 'foto', nombre: 'Fotografía' },
  { tipo: 'responsiva', nombre: 'Carta responsiva' },
]

export const DOCUMENTO_DT = { tipo: 'identificacion_oficial', nombre: 'Identificación oficial del DT' }

export const MAX_BYTES = 10 * 1024 * 1024

const TIPOS_GENERALES = ['application/pdf', 'image/jpeg', 'image/png']
const TIPOS_FOTO = ['image/jpeg', 'image/png']

/** Formatos aceptados para el atributo `accept` y para el texto de ayuda (se muestran ANTES de elegir). */
export function formatos(tipo) {
  return tipo === 'foto'
    ? { accept: TIPOS_FOTO.join(','), texto: 'JPG o PNG · máximo 10 MB' }
    : { accept: TIPOS_GENERALES.join(','), texto: 'PDF, JPG o PNG · máximo 10 MB' }
}

/**
 * Revisa el archivo antes de subirlo, para no gastar datos del celular en algo que la API rechazaría.
 * La API vuelve a validar por el contenido real del archivo.
 */
export function validarArchivo(archivo, tipo) {
  if (!archivo) return 'Elige un archivo'
  const permitidos = tipo === 'foto' ? TIPOS_FOTO : TIPOS_GENERALES
  if (archivo.type && !permitidos.includes(archivo.type)) {
    return tipo === 'foto' ? 'La foto debe ser una imagen JPG o PNG' : 'Solo se aceptan archivos PDF, JPG o PNG'
  }
  if (archivo.size > MAX_BYTES) return 'El archivo excede el máximo de 10 MB'
  if (archivo.size === 0) return 'El archivo está vacío'
  return null
}

export const MOTIVOS_RECHAZO = {
  ilegible: 'No se puede leer',
  no_corresponde: 'No corresponde al documento pedido',
  incompleto: 'Está incompleto',
  sin_firma: 'Falta la firma',
  foto_no_valida: 'La foto no es válida',
  otro: 'Otro motivo',
}

export const ESTADOS_DOCUMENTO = {
  pendiente: { texto: 'En revisión', tono: 'info' },
  aprobado: { texto: 'Aprobado', tono: 'exito' },
  rechazado: { texto: 'Rechazado', tono: 'peligro' },
}

export const ESTADOS_JUGADOR = {
  pendiente: { texto: 'Pendiente', tono: 'neutro' },
  aprobado: { texto: 'Aprobado', tono: 'exito' },
  rechazado: { texto: 'Rechazado', tono: 'peligro' },
  cambios_solicitados: { texto: 'Cambios solicitados', tono: 'advertencia' },
}

export function tamanoLegible(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
