import { Link } from 'react-router-dom'

// Lugar reservado para las pantallas que se construyen en las siguientes tareas de ECYD-34.
export default function EnConstruccionPage({ titulo }) {
  return (
    <section className="container status-page">
      <span className="eyebrow">Próximamente</span>
      <h1>{titulo}</h1>
      <p className="lead">Esta sección está en construcción.</p>
      <Link to="/" className="btn btn-ghost">Volver al inicio</Link>
    </section>
  )
}
