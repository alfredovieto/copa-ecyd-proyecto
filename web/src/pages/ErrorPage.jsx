import PublicLayout from '../components/layout/PublicLayout'

// No se muestra el detalle del error: podría incluir datos de la persona
// (mismo criterio que la página de error del proyecto original).
export default function ErrorPage() {
  return (
    <PublicLayout>
      <section className="container status-page" role="alert">
        <span className="eyebrow">Algo salió mal</span>
        <h1>No pudimos mostrar esta página</h1>
        <p className="lead">Intenta de nuevo en unos momentos.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </section>
    </PublicLayout>
  )
}
