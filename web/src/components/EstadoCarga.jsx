// Estados de carga y error reutilizables para cualquier dato que viene de la API.

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="estado-carga" role="status">
      <span className="estado-carga__spinner" aria-hidden="true" />
      {texto}
    </div>
  )
}

export function ErrorCarga({ mensaje, onReintentar }) {
  return (
    <div className="aviso aviso--peligro" role="alert">
      <p>{mensaje}</p>
      {onReintentar && (
        <button type="button" className="btn btn-ghost" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  )
}
