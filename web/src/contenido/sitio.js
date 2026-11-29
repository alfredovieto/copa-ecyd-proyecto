/**
 * Textos institucionales del sitio que NO viven en la base de datos.
 * Las fechas, categorías, precios y cupos SIEMPRE vienen de la API (edición activa);
 * aquí solo va el contenido que el comité edita a mano.
 * Origen: prototipo de Claude Design (Inicio y Ubicación).
 */

export const PILARES = [
  {
    titulo: 'Pasión',
    texto: 'Días de competencia donde cada equipo deja todo en la cancha, porque jugar al máximo también es una forma de agradecer.',
  },
  {
    titulo: 'Fraternidad',
    texto: 'Equipos de toda la región se encuentran como hermanos. La rivalidad termina al silbatazo final; la amistad permanece.',
  },
  {
    titulo: 'Fe',
    texto: 'Misa de apertura, momentos de oración y formación. Cristo en el centro del torneo y de la vida.',
  },
]

export const PASOS_INSCRIPCION = [
  { titulo: 'Registra al equipo', texto: 'Nombre, institución, categoría, responsable y director técnico. Recibes un código de acceso.' },
  { titulo: 'Agrega a los jugadores', texto: 'Datos de cada jugador y de su padre, madre o tutor. La categoría valida su año de nacimiento.' },
  { titulo: 'Sube los documentos', texto: 'Desde el celular: foto o PDF del acta, la CURP, la foto y la responsiva de cada jugador.' },
  { titulo: 'Envía y paga', texto: 'Cuando todo está completo envías la inscripción, pagas y el comité la revisa.' },
]

export const DOCUMENTOS_REQUERIDOS = [
  { titulo: 'Acta de nacimiento', detalle: 'De cada jugador.' },
  { titulo: 'CURP', detalle: 'De cada jugador; debe coincidir con su fecha de nacimiento.' },
  { titulo: 'Fotografía', detalle: 'De cada jugador, de frente y reciente.' },
  { titulo: 'Carta responsiva', detalle: 'Firmada por el padre, madre o tutor de cada jugador.' },
  { titulo: 'Identificación oficial', detalle: 'Del director técnico del equipo.' },
]

// Formatos y peso que acepta la API (BR-DOC): se muestran ANTES de elegir el archivo.
export const FORMATOS_ACEPTADOS = 'PDF, JPG o PNG · máximo 10 MB por archivo'

export const SEDE = {
  nombre: 'Super Akí',
  ciudad: 'Mérida, Yucatán',
  direccion: 'Av. Itzaes con Calle 59, Centro, Mérida, Yuc.',
  acceso: 'Entrada norte · vehicular y peatonal',
  indicaciones:
    'Acceso fácil desde el periférico. Estacionamiento gratuito para equipos registrados; presenta la credencial del equipo en la caseta.',
  mapa: 'https://maps.google.com/?q=Super+Aki+Merida',
}

export const INFO_PRACTICA = [
  {
    titulo: 'Acreditación',
    texto: 'Cada equipo aprobado recoge sus credenciales en la sede antes del primer partido. El comité confirma fecha y horario.',
  },
  {
    titulo: 'Misa de apertura',
    texto: 'Abre el torneo en la sede. Asistencia obligatoria para responsables y capitanes; abierta a las familias.',
  },
  {
    titulo: 'Hospedaje',
    texto: 'Para equipos que vienen de fuera de Mérida hay hoteles a pocos minutos de la sede. Pregunta al comité por los convenios.',
  },
]

export const CONTACTO_EMAIL = 'contacto@copaecydmerida.org'
