import { useEffect, useRef, useState } from 'react'
import Campo from '../form/Campo'
import { cuerpoJugador, validarJugador } from '../../utils/validacion'

const VACIO = { nombres: '', apellidos: '', fechaNacimiento: '', curp: '', nombreTutor: '', telefonoTutor: '', numeroCamiseta: '' }

// Errores de negocio de la API que corresponden a un campo concreto.
const ERROR_A_CAMPO = {
  CURP_NO_COINCIDE: 'curp',
  CURP_DUPLICADA: 'curp',
  CURP_INVALIDA: 'curp',
  EDAD_FUERA_DE_CATEGORIA: 'fechaNacimiento',
}

export default function FormularioJugador({ categoria, jugador, onGuardar, onCancelar }) {
  const [datos, setDatos] = useState(() =>
    jugador ? { ...jugador, numeroCamiseta: jugador.numeroCamiseta ?? '' } : VACIO,
  )
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [enfoque, setEnfoque] = useState(0)
  const formulario = useRef(null)

  useEffect(() => {
    const destino = enfoque === 0 ? 'input' : '[aria-invalid="true"]'
    formulario.current?.querySelector(destino)?.focus()
  }, [enfoque])

  const cambiar = (campo, transformar = (v) => v) => (e) => setDatos((d) => ({ ...d, [campo]: transformar(e.target.value) }))

  async function guardar(evento) {
    evento.preventDefault()
    if (guardando) return
    const encontrados = validarJugador(datos, categoria)
    setErrores(encontrados)
    setErrorGeneral(null)
    if (Object.keys(encontrados).length > 0) return setEnfoque((n) => n + 1)

    setGuardando(true)
    try {
      await onGuardar(cuerpoJugador(datos))
    } catch (error) {
      const campo = ERROR_A_CAMPO[error.codigo]
      if (error.esValidacion) setErrores(error.campos)
      else if (campo) setErrores({ [campo]: error.message })
      else setErrorGeneral(error.message)
      if (error.esValidacion || campo) setEnfoque((n) => n + 1)
      setGuardando(false)
    }
  }

  const titulo = jugador ? `Editar a ${jugador.nombres} ${jugador.apellidos}` : 'Agregar jugador'

  return (
    <form ref={formulario} className="formulario formulario--jugador" onSubmit={guardar} noValidate aria-label={titulo}>
      <h3>{titulo}</h3>
      {errorGeneral && (
        <div className="aviso aviso--peligro" role="alert">
          <p>{errorGeneral}</p>
        </div>
      )}
      <div className="formulario__fila">
        <Campo etiqueta="Nombre(s)" error={errores.nombres}>
          {(p) => <input {...p} type="text" autoComplete="off" maxLength={80} value={datos.nombres} onChange={cambiar('nombres')} />}
        </Campo>
        <Campo etiqueta="Apellidos" error={errores.apellidos}>
          {(p) => <input {...p} type="text" autoComplete="off" maxLength={80} value={datos.apellidos} onChange={cambiar('apellidos')} />}
        </Campo>
      </div>
      <div className="formulario__fila">
        <Campo
          etiqueta="Fecha de nacimiento"
          ayuda={`${categoria.nombre}: nacidos de ${categoria.anioNacimientoDesde} a ${categoria.anioNacimientoHasta}.`}
          error={errores.fechaNacimiento}
        >
          {(p) => <input {...p} type="date" value={datos.fechaNacimiento} onChange={cambiar('fechaNacimiento')} />}
        </Campo>
        <Campo etiqueta="CURP" ayuda="18 caracteres; su fecha debe coincidir con la de nacimiento." error={errores.curp}>
          {(p) => (
            <input
              {...p}
              type="text"
              className="entrada-codigo"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={18}
              value={datos.curp}
              onChange={cambiar('curp', (v) => v.toUpperCase().replace(/\s/g, ''))}
            />
          )}
        </Campo>
      </div>
      <div className="formulario__fila">
        <Campo etiqueta="Padre, madre o tutor" error={errores.nombreTutor}>
          {(p) => <input {...p} type="text" autoComplete="off" maxLength={120} value={datos.nombreTutor} onChange={cambiar('nombreTutor')} />}
        </Campo>
        <Campo etiqueta="Teléfono del tutor" ayuda="10 dígitos." error={errores.telefonoTutor}>
          {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="off" value={datos.telefonoTutor} onChange={cambiar('telefonoTutor')} />}
        </Campo>
      </div>
      <Campo etiqueta="Número de camiseta" obligatorio={false} ayuda="De 0 a 99." error={errores.numeroCamiseta}>
        {(p) => (
          <input {...p} type="text" inputMode="numeric" maxLength={2} className="entrada-corta" value={datos.numeroCamiseta} onChange={cambiar('numeroCamiseta')} />
        )}
      </Campo>
      <div className="formulario__acciones">
        <button type="button" className="btn btn-ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={guardando} aria-busy={guardando}>
          {guardando ? 'Guardando…' : jugador ? 'Guardar cambios' : 'Agregar jugador'}
        </button>
      </div>
    </form>
  )
}
