import { useId, useState } from 'react'
import Insignia from '../Insignia'
import { ESTADOS_DOCUMENTO, MOTIVOS_RECHAZO, formatos, validarArchivo } from '../../utils/documentos'

/**
 * Un documento requerido: su estado y, si se puede editar, el botón para subirlo o reemplazarlo.
 * Formatos y peso se indican ANTES de elegir el archivo (design-system §4, regla 6).
 * En el celular, el selector permite tomar la foto con la cámara o elegir un archivo.
 */
export default function FilaDocumento({ id: idFila, nombre, tipo, documento, de, editable, onSubir }) {
  const id = useId()
  const [estado, setEstado] = useState({ subiendo: false, error: null, exito: null })
  const { accept, texto } = formatos(tipo)
  const info = documento ? ESTADOS_DOCUMENTO[documento.estado] : null

  async function elegir(evento) {
    const archivo = evento.target.files?.[0]
    evento.target.value = '' // permite volver a elegir el mismo archivo
    if (!archivo) return

    const problema = validarArchivo(archivo, tipo)
    if (problema) {
      setEstado({ subiendo: false, error: problema, exito: null })
      return
    }
    setEstado({ subiendo: true, error: null, exito: null })
    try {
      await onSubir(archivo)
      setEstado({ subiendo: false, error: null, exito: `${nombre} subido. Queda en revisión del comité.` })
    } catch (error) {
      setEstado({ subiendo: false, error: error.message, exito: null })
    }
  }

  return (
    <li className="documento" id={idFila} tabIndex={idFila ? -1 : undefined}>
      <div className="documento__encabezado">
        <span className="documento__nombre">{nombre}</span>
        {info ? <Insignia texto={info.texto} tono={info.tono} /> : <Insignia texto="Falta subirlo" tono="advertencia" />}
      </div>

      {documento?.estado === 'rechazado' && (
        <p className="documento__rechazo">
          Motivo: {MOTIVOS_RECHAZO[documento.motivoRechazo] ?? documento.motivoRechazo}
          {documento.comentarioRechazo ? ` — ${documento.comentarioRechazo}` : ''}. Sube uno nuevo para corregirlo.
        </p>
      )}

      {editable && (
        <div className="documento__subir">
          <input
            id={id}
            type="file"
            className="documento__archivo"
            accept={accept}
            onChange={elegir}
            disabled={estado.subiendo}
            aria-label={`${documento ? 'Reemplazar' : 'Subir'} ${nombre.toLowerCase()} de ${de}`}
            aria-describedby={`${id}-formatos`}
          />
          <label htmlFor={id} className={`btn btn-ghost btn--chico${estado.subiendo ? ' btn--ocupado' : ''}`} aria-hidden="true">
            {estado.subiendo ? 'Subiendo…' : documento ? 'Reemplazar' : 'Subir archivo'}
          </label>
          <span id={`${id}-formatos`} className="documento__formatos">
            {texto}
          </span>
        </div>
      )}

      <p className="documento__mensaje" role="status" aria-live="polite">
        {estado.subiendo && `Subiendo ${nombre.toLowerCase()}…`}
        {estado.exito}
      </p>
      {estado.error && (
        <p className="campo__error" role="alert">
          {estado.error}
        </p>
      )}
    </li>
  )
}
