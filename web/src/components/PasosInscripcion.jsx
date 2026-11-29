export const PASOS = ['Equipo', 'Responsable y DT', 'Jugadores', 'Documentos', 'Envío']

/**
 * Progreso del trámite siempre visible (design-system §4, regla 2).
 * `actual` es el índice del paso en curso (0 = Equipo); los anteriores se marcan completados.
 */
export default function PasosInscripcion({ actual }) {
  return (
    <nav className="pasos-inscripcion" aria-label="Progreso de la inscripción">
      <p className="pasos-inscripcion__resumen">
        Paso {actual + 1} de {PASOS.length}: <strong>{PASOS[actual]}</strong>
      </p>
      <ol className="pasos-inscripcion__lista">
        {PASOS.map((paso, i) => {
          const estado = i < actual ? 'hecho' : i === actual ? 'actual' : 'pendiente'
          return (
            <li key={paso} className={`pasos-inscripcion__paso pasos-inscripcion__paso--${estado}`} aria-current={i === actual ? 'step' : undefined}>
              <span className="pasos-inscripcion__numero" aria-hidden="true">
                {i < actual ? '✓' : i + 1}
              </span>
              <span className="pasos-inscripcion__texto">
                {paso}
                {i < actual && ' '}
                {i < actual && <span className="sr-only">(completado)</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
