import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="container status-page">
      <span className="eyebrow">Error 404</span>
      <h1>Página no encontrada</h1>
      <p className="lead">La página que buscas no existe o cambió de dirección.</p>
      <Link to="/" className="btn btn-primary">Volver al inicio</Link>
    </section>
  )
}
