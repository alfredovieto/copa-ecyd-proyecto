import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSesionPanel } from './SesionPanel'
import Campo from '../components/form/Campo'
import AvisoServidor from '../components/AvisoServidor'
import { correo } from '../utils/validacion'

export default function PanelLoginPage() {
  const { estado, entrar, aviso } = useSesionPanel()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const destino = ubicacion.state?.desde ?? '/panel'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [enfoque, setEnfoque] = useState(0)
  const formulario = useRef(null)

  // Con errores, el foco va al primer campo inválido (design-system §6)
  useEffect(() => {
    if (enfoque > 0) formulario.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [enfoque])

  if (estado === 'activa') return <Navigate to={destino} replace />

  async function enviar(evento) {
    evento.preventDefault()
    if (enviando) return
    const encontrados = {}
    const errorCorreo = correo(email)
    if (errorCorreo) encontrados.email = errorCorreo
    if (!password) encontrados.password = 'La contraseña es obligatoria'
    setErrores(encontrados)
    setErrorGeneral(null)
    if (Object.keys(encontrados).length > 0) {
      setEnfoque((n) => n + 1)
      return
    }

    setEnviando(true)
    try {
      await entrar(email.trim(), password)
      navegar(destino, { replace: true })
    } catch (error) {
      // 401: correo o contraseña incorrectos · 429: demasiados intentos (límite de la API)
      setErrorGeneral(error.esValidacion ? 'Revisa los datos.' : error.message)
      setErrores(error.campos ?? {})
      setPassword('')
      setEnviando(false)
    }
  }

  return (
    <div className="app-shell panel-login">
      <AvisoServidor />
      <main className="container panel-login__contenido">
        <Link to="/" className="brand">
          Copa&nbsp;<span className="brand__accent">ECYD</span>&nbsp;Mérida
        </Link>
        <section className="formulario panel-login__tarjeta" aria-labelledby="titulo-login">
          <div>
            <span className="eyebrow">Panel del comité</span>
            <h1 id="titulo-login">Iniciar sesión</h1>
          </div>
          {aviso && !errorGeneral && (
            <div className="aviso aviso--info" role="status">
              <p>{aviso}</p>
            </div>
          )}
          {errorGeneral && (
            <div className="aviso aviso--peligro" role="alert">
              <p>{errorGeneral}</p>
            </div>
          )}
          <form ref={formulario} className="envio" onSubmit={enviar} noValidate>
            <Campo etiqueta="Correo" error={errores.email}>
              {(p) => (
                <input {...p} type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              )}
            </Campo>
            <Campo etiqueta="Contraseña" error={errores.password}>
              {(p) => (
                <input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
            </Campo>
            <button type="submit" className="btn btn-primary" disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
          <p className="campo__ayuda">Solo para el comité organizador. Los responsables de equipo entran con su código de acceso.</p>
        </section>
      </main>
    </div>
  )
}
