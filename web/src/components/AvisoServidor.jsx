import { useServidorDespertando } from '../api/estadoServidor'

// Aviso mientras la API de Render despierta (la primera petición puede tardar hasta un minuto).
export default function AvisoServidor() {
  const despertando = useServidorDespertando()

  return (
    <div className="aviso-servidor" role="status" aria-live="polite">
      {despertando && (
        <p className="aviso-servidor__texto">
          <span className="aviso-servidor__punto" aria-hidden="true" />
          Despertando el servidor… la primera carga puede tardar hasta un minuto.
        </p>
      )}
    </div>
  )
}
