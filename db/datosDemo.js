/**
 * Datos inventados para la base de demostración (npm run db:demo). Los jugadores representan
 * menores de edad: nombres comunes combinados al azar, CURP con prefijo DEMO, teléfonos 9990…
 * y correos @demo.local. Nada corresponde a personas o escuelas reales.
 */

const NOMBRES = {
  varonil: ['Santiago', 'Mateo', 'Sebastián', 'Leonardo', 'Diego', 'Emiliano', 'Daniel', 'Miguel', 'Gael', 'Iker',
    'Rodrigo', 'Andrés', 'Tomás', 'Joaquín', 'Bruno', 'Nicolás', 'Pablo', 'Hugo'],
  femenil: ['Valentina', 'Sofía', 'Regina', 'Camila', 'Ximena', 'Renata', 'Mariana', 'Victoria', 'Romina', 'Paula',
    'Daniela', 'Fernanda', 'Natalia', 'Andrea', 'Lucía', 'Isabella', 'Julieta', 'Elena'],
}
const APELLIDOS = ['Pérez', 'Gómez', 'Canul', 'Pech', 'Ramírez', 'Chan', 'Torres', 'Uc', 'Herrera', 'May', 'Vázquez',
  'Cruz', 'Solís', 'Poot', 'Medina', 'Ek', 'Castillo', 'Dzul', 'Ortega', 'Cetina']
const ADULTOS = ['Laura', 'Jorge', 'Patricia', 'Ricardo', 'Gabriela', 'Fernando', 'Claudia', 'Alejandro', 'Mónica', 'Héctor']
const INSTITUCIONES = ['Colegio Demo Norte', 'Colegio Demo Sur', 'Instituto Demo Oriente', 'Instituto Demo Poniente',
  'Academia Demo Centro', 'Escuela Demo del Sol', 'Colegio Demo Las Palmas', 'Instituto Demo Peninsular']
const CIUDADES = ['Mérida', 'Mérida', 'Mérida', 'Progreso', 'Valladolid', 'Umán', 'Kanasín']

/**
 * Situación de los documentos de cada inscripción:
 *  ninguno   → jugadores sin documentos (o sin jugadores)
 *  parcial   → algunos documentos cargados, falta la identificación del DT
 *  pendiente → todo cargado, nada revisado todavía
 *  mixto     → parte de los jugadores ya revisados y aprobados
 *  rechazo   → casi todo aprobado, con un documento rechazado
 *  aprobado  → todo aprobado
 */
const EQUIPOS_DEMO = {
  SUB12V: [
    { nombre: 'Jaguares Demo', estado: 'aprobada', jugadores: 8, docs: 'aprobado', pago: 'cortesia' },
    { nombre: 'Venados Demo', estado: 'en_revision', jugadores: 7, docs: 'mixto', pago: 'pagado' },
    { nombre: 'Leones Demo', estado: 'en_revision', jugadores: 6, docs: 'rechazo', pago: 'pendiente' },
    { nombre: 'Pumas Demo', estado: 'enviada', jugadores: 9, docs: 'pendiente', pago: 'pagado' },
    { nombre: 'Lobos Demo', estado: 'enviada', jugadores: 5, docs: 'pendiente', pago: 'pendiente' },
    { nombre: 'Toros Demo', estado: 'cambios_solicitados', jugadores: 7, docs: 'rechazo', rechazo: 'foto', pago: 'pagado',
      motivo: 'La fotografía de un jugador no es válida: sube una foto de frente y con fondo claro.' },
    { nombre: 'Búhos Demo', estado: 'borrador', jugadores: 4, docs: 'parcial' },
    { nombre: 'Delfines Demo', estado: 'borrador', jugadores: 0, docs: 'ninguno' },
    { nombre: 'Cóndores Demo', estado: 'rechazada', jugadores: 6, docs: 'rechazo', pago: 'pendiente',
      motivo: 'Los documentos no corresponden a los jugadores registrados.' },
  ],
  SUB15V: [
    { nombre: 'Panteras Demo', estado: 'aprobada', jugadores: 11, docs: 'aprobado', pago: 'pagado' },
    { nombre: 'Coyotes Demo', estado: 'aprobada', jugadores: 9, docs: 'aprobado', pago: 'pagado' },
    { nombre: 'Osos Demo', estado: 'en_revision', jugadores: 10, docs: 'mixto', pago: 'pagado' },
    { nombre: 'Zorros Demo', estado: 'en_revision', jugadores: 8, docs: 'rechazo', pago: 'pagado' },
    { nombre: 'Rayos Demo', estado: 'enviada', jugadores: 7, docs: 'pendiente', pago: 'pendiente' },
    { nombre: 'Titanes Demo', estado: 'cambios_solicitados', jugadores: 9, docs: 'rechazo', rechazo: 'acta_nacimiento', pago: 'pendiente',
      motivo: 'El acta de nacimiento de un jugador es ilegible: vuelve a escanearla.' },
    { nombre: 'Guerreros Demo', estado: 'borrador', jugadores: 6, docs: 'parcial' },
    { nombre: 'Volcanes Demo', estado: 'borrador', jugadores: 3, docs: 'ninguno' },
    { nombre: 'Truenos Demo', estado: 'cancelada', jugadores: 7, docs: 'pendiente', pago: 'pendiente',
      motivo: 'El equipo se retiró del torneo.' },
  ],
  SUB15F: [
    { nombre: 'Gacelas Demo', estado: 'aprobada', jugadores: 10, docs: 'aprobado', pago: 'pagado' },
    { nombre: 'Estrellas Demo', estado: 'aprobada', jugadores: 8, docs: 'aprobado', pago: 'cortesia' },
    { nombre: 'Mariposas Demo', estado: 'en_revision', jugadores: 9, docs: 'mixto', pago: 'pagado' },
    { nombre: 'Colibríes Demo', estado: 'en_revision', jugadores: 7, docs: 'rechazo', pago: 'pendiente' },
    { nombre: 'Golondrinas Demo', estado: 'enviada', jugadores: 8, docs: 'pendiente', pago: 'pagado' },
    { nombre: 'Flamencos Demo', estado: 'enviada', jugadores: 6, docs: 'pendiente', pago: 'pendiente' },
    { nombre: 'Garzas Demo', estado: 'cambios_solicitados', jugadores: 8, docs: 'rechazo', rechazo: 'responsiva', pago: 'pagado',
      motivo: 'Falta la firma del tutor en la carta responsiva de una jugadora.' },
    { nombre: 'Libélulas Demo', estado: 'borrador', jugadores: 5, docs: 'parcial' },
    { nombre: 'Lunas Demo', estado: 'borrador', jugadores: 0, docs: 'ninguno' },
  ],
}

// Documento rechazado en los escenarios "rechazo" (se elige por `rechazo` o en rotación)
const RECHAZOS = [
  { tipo: 'foto', motivo: 'foto_no_valida', comentario: 'La foto no es de frente.' },
  { tipo: 'acta_nacimiento', motivo: 'ilegible', comentario: null },
  { tipo: 'responsiva', motivo: 'sin_firma', comentario: null },
]

module.exports = { NOMBRES, APELLIDOS, ADULTOS, INSTITUCIONES, CIUDADES, EQUIPOS_DEMO, RECHAZOS }
