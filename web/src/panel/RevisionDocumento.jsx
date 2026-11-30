import { useId, useState } from 'react'
import { obtenerUrlDocumento, revisarDocumento } from '../api/endpoints'
import { MOTIVOS_RECHAZO } from '../utils/documentos'

/**
 * Acciones de Registro sobre un documento: verlo (URL firmada de 5 minutos), aprobarlo o
 * rechazarlo con motivo (BR-DOC-04). Cada consulta del archivo queda en la auditoría.
 */
export default function RevisionDocumento({ documento, nombre, puedeDecidir, onCambio }) {
  const id = useId()
  const [modo, setModo] = useState(null) // null | 'rechazar'
  const [motivo, setMotivo] = useState('')
  const [comentario, setComentario] = useState('')
  const [ocupado, setOcupado] = useState(null) // 'ver' | 'aprobar' | 'rechazar'
  const [error, setError] = useState(null)
  const [enlace, setEnlace] = useState(null)

  async function ver() {
    setError(null)
    // La pestaña se abre en el clic (si se abre después de esperar a la API, el navegador la bloquea)
    const ventana = window.open('', '_blank')
    setOcupado('ver')
    try {
      const { url } = await obtenerUrlDocumento(documento.id)
      if (ventana) {
        ventana.opener = null
        ventana.location.href = url
      } else {
        setEnlace(url) // si el navegador bloqueó la pestaña, se ofrece el enlace
      }
    } catch (e) {
      ventana?.close()
      setError(e.message)
    } finally {
      setOcupado(null)
    }
  }

  async function decidir(revision) {
    setOcupado(revision.estado === 'aprobado' ? 'aprobar' : 'rechazar')
    setError(null)
    try {
      await revisarDocumento(documento.id, revision)
      setModo(null)
      setMotivo('')
      setComentario('')
      await onCambio(`${nombre[0].toUpperCase()}${nombre.slice(1)}: ${revision.estado}.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setOcupado(null)
    }
  }

  function rechazar(evento) {
    evento.preventDefault()
    if (!motivo) return setError('Elige el motivo del rechazo.')
    if (motivo === 'otro' && !comentario.trim()) return setError('Con el motivo "Otro motivo" escribe un comentario.')
    decidir({ estado: 'rechazado', motivoRechazo: motivo, ...(comentario.trim() ? { comentarioRechazo: comentario.trim() } : {}) })
  }

  return (
    <div className="revision">
      <div className="revision__botones">
        <button type="button" className="btn btn-ghost btn--chico" onClick={ver} disabled={Boolean(ocupado)} aria-label={`Ver ${nombre}`}>
          {ocupado === 'ver' ? 'Abriendo…' : 'Ver'}
        </button>
        {puedeDecidir && documento.estado !== 'aprobado' && (
          <button
            type="button"
            className="btn btn-primary btn--chico"
            onClick={() => decidir({ estado: 'aprobado' })}
            disabled={Boolean(ocupado)}
            aria-label={`Aprobar ${nombre}`}
          >
            {ocupado === 'aprobar' ? 'Aprobando…' : 'Aprobar'}
          </button>
        )}
        {puedeDecidir && documento.estado !== 'rechazado' && modo !== 'rechazar' && (
          <button
            type="button"
            className="btn btn-ghost btn--chico btn--peligro"
            onClick={() => setModo('rechazar')}
            disabled={Boolean(ocupado)}
            aria-label={`Rechazar ${nombre}`}
          >
            Rechazar
          </button>
        )}
      </div>

      {enlace && (
        <p className="campo__ayuda">
          Tu navegador bloqueó la pestaña nueva.{' '}
          <a href={enlace} target="_blank" rel="noopener noreferrer">
            Abrir {nombre}
          </a>{' '}
          (el enlace vence en 5 minutos).
        </p>
      )}

      {modo === 'rechazar' && (
        <form className="revision__rechazo" onSubmit={rechazar} aria-label={`Rechazar ${nombre}`} noValidate>
          <label className="filtro" htmlFor={`${id}-motivo`}>
            <span>Motivo del rechazo</span>
            <select id={`${id}-motivo`} value={motivo} onChange={(e) => setMotivo(e.target.value)} required>
              <option value="">Elige un motivo</option>
              {Object.entries(MOTIVOS_RECHAZO).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </label>
          <label className="filtro" htmlFor={`${id}-comentario`}>
            <span>Comentario para el responsable{motivo === 'otro' ? '' : ' (opcional)'}</span>
            <textarea id={`${id}-comentario`} rows={2} maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </label>
          <div className="actions">
            <button type="button" className="btn btn-ghost btn--chico" onClick={() => setModo(null)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary btn--chico" disabled={Boolean(ocupado)}>
              {ocupado === 'rechazar' ? 'Rechazando…' : 'Confirmar rechazo'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="campo__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
