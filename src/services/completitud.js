/**
 * Qué le falta a una inscripción para poder enviarse (PROYECTO.md §5.1).
 * Función pura: recibe el detalle ya consultado y devuelve la lista de pendientes.
 * La usan el detalle (para mostrarle al responsable qué falta) y el envío (para bloquearlo).
 */
const DOCUMENTOS_JUGADOR = ['acta_nacimiento', 'curp', 'foto', 'responsiva']

const evaluarCompletitud = ({ categoria, jugadores = [], documentoDt, aceptaReglamento }) => {
  const pendientes = []
  const total = jugadores.length

  if (total < categoria.minJugadores) {
    pendientes.push({
      codigo: 'JUGADORES_INSUFICIENTES',
      mensaje: `Se necesitan al menos ${categoria.minJugadores} jugadores (hay ${total})`,
    })
  }
  if (total > categoria.maxJugadores) {
    pendientes.push({
      codigo: 'JUGADORES_EXCEDIDOS',
      mensaje: `El máximo es ${categoria.maxJugadores} jugadores (hay ${total})`,
    })
  }

  for (const jugador of jugadores) {
    const cargados = new Set((jugador.documentos ?? []).map((d) => d.tipo))
    const faltantes = DOCUMENTOS_JUGADOR.filter((tipo) => !cargados.has(tipo))
    if (faltantes.length > 0) {
      pendientes.push({
        codigo: 'DOCUMENTOS_JUGADOR_FALTANTES',
        mensaje: `A ${jugador.nombres} ${jugador.apellidos} le faltan: ${faltantes.join(', ')}`,
        jugadorId: jugador.id,
        faltantes,
      })
    }
  }

  if (!documentoDt) {
    pendientes.push({ codigo: 'IDENTIFICACION_DT_FALTANTE', mensaje: 'Falta la identificación oficial del DT' })
  }

  if (!aceptaReglamento) {
    pendientes.push({ codigo: 'REGLAMENTO_NO_ACEPTADO', mensaje: 'Falta aceptar el reglamento' })
  }

  return pendientes
}

module.exports = { evaluarCompletitud, DOCUMENTOS_JUGADOR }
