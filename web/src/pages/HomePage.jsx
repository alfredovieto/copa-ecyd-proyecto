import { Link } from 'react-router-dom'

// Versión base del Inicio. El hero, las categorías y las secciones con datos reales
// de la edición llegan en ECYD-37.
export default function HomePage() {
  return (
    <section className="container status-page">
      <span className="eyebrow">Inscripciones abiertas</span>
      <h1>Copa ECYD Mérida</h1>
      <p className="lead">Registra a tu equipo, sus jugadores y documentos desde el celular, y da seguimiento a la revisión hasta quedar inscrito.</p>
      <div className="actions">
        <Link to="/inscripcion" className="btn btn-primary">Inscribir a mi equipo</Link>
        <Link to="/mi-inscripcion" className="btn btn-ghost">Ya tengo un código</Link>
      </div>
    </section>
  )
}
