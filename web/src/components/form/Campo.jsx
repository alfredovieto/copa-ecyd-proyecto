import { useId } from 'react'

/**
 * Campo de formulario accesible (design-system §3 FormField y §6):
 * label asociado, ayuda y error ligados con aria-describedby, aria-invalid e indicador de obligatorio.
 * `children` recibe las props que debe llevar el control (id, aria-*).
 */
export default function Campo({ etiqueta, ayuda, error, obligatorio = true, children }) {
  const id = useId()
  const idAyuda = ayuda ? `${id}-ayuda` : undefined
  const idError = error ? `${id}-error` : undefined
  const describedBy = [idAyuda, idError].filter(Boolean).join(' ') || undefined

  return (
    <div className={`campo${error ? ' campo--error' : ''}`}>
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
        {obligatorio ? (
          <span className="campo__obligatorio" aria-hidden="true">
            {' '}
            *
          </span>
        ) : (
          <span className="campo__opcional"> (opcional)</span>
        )}
      </label>
      {ayuda && (
        <p id={idAyuda} className="campo__ayuda">
          {ayuda}
        </p>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required: obligatorio })}
      {error && (
        <p id={idError} className="campo__error">
          {error}
        </p>
      )}
    </div>
  )
}
