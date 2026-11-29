import { useState } from 'react'

/** Muestra el código de acceso con un botón para copiarlo. */
export default function CodigoAcceso({ codigo }) {
  const [estado, setEstado] = useState('')

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setEstado('Código copiado')
    } catch {
      setEstado('No se pudo copiar: selecciona el código y cópialo a mano')
    }
  }

  return (
    <div className="codigo-acceso">
      <p className="codigo-acceso__etiqueta" id="etiqueta-codigo">
        Tu código de acceso
      </p>
      <code className="codigo-acceso__valor" aria-labelledby="etiqueta-codigo">
        {codigo}
      </code>
      <div className="codigo-acceso__acciones">
        <button type="button" className="btn btn-ghost" onClick={copiar}>
          Copiar código
        </button>
        <span className="codigo-acceso__estado" role="status" aria-live="polite">
          {estado}
        </span>
      </div>
    </div>
  )
}
