/**
 * Validaciones del lado del cliente: las MISMAS reglas que la API (src/validators del backend),
 * con los mismos mensajes, para avisar junto al campo antes de enviar.
 * La API vuelve a validar todo: esto solo mejora la experiencia.
 */

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function texto(valor, campo, max = 120) {
  const limpio = (valor ?? '').trim()
  if (!limpio) return `Escribe ${campo.charAt(0).toLowerCase()}${campo.slice(1)}`
  if (limpio.length > max) return `Máximo ${max} caracteres`
  return null
}

export function correo(valor) {
  const limpio = (valor ?? '').trim()
  if (!limpio) return 'El correo es obligatorio'
  if (!CORREO.test(limpio)) return 'Correo inválido'
  return null
}

/** Teléfono de 10 dígitos; se aceptan espacios, guiones y paréntesis. */
export function telefono(valor) {
  const digitos = (valor ?? '').replace(/[\s()-]/g, '')
  if (!digitos) return 'El teléfono es obligatorio'
  if (!/^\d{10}$/.test(digitos)) return 'El teléfono debe tener 10 dígitos'
  return null
}

/** Devuelve solo los campos con error: { 'equipo.nombre': 'mensaje', ... } */
export function soloErrores(errores) {
  return Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje))
}

export function validarEquipo(equipo) {
  return soloErrores({
    'equipo.nombre': texto(equipo.nombre, 'El nombre del equipo', 80),
    'equipo.institucion': texto(equipo.institucion, 'La institución'),
    'equipo.ciudad': texto(equipo.ciudad, 'La ciudad', 80),
    'equipo.categoriaId': equipo.categoriaId ? null : 'Elige la categoría',
  })
}

function validarAdulto(adulto, prefijo) {
  return {
    [`${prefijo}.nombreCompleto`]: texto(adulto.nombreCompleto, 'El nombre completo'),
    [`${prefijo}.email`]: correo(adulto.email),
    [`${prefijo}.telefono`]: telefono(adulto.telefono),
  }
}

export function validarAdultos({ responsable, dt, dtEsResponsable }) {
  return soloErrores({
    ...validarAdulto(responsable, 'responsable'),
    ...(dtEsResponsable ? {} : validarAdulto(dt, 'dt')),
  })
}

const CURP = /^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/

function fechaValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor ?? '')) return false
  const fecha = new Date(`${valor}T00:00:00Z`)
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
}

/**
 * Reglas del jugador (validators/jugadores.js y utils/elegibilidad.js de la API):
 * formato, CURP coherente con la fecha (BR-PLAYER-10) y año dentro de la categoría (BR-PLAYER-02).
 */
export function validarJugador(jugador, categoria) {
  const errores = {
    nombres: texto(jugador.nombres, 'El nombre', 80),
    apellidos: texto(jugador.apellidos, 'Los apellidos', 80),
    nombreTutor: texto(jugador.nombreTutor, 'El nombre del padre, madre o tutor'),
    telefonoTutor: telefono(jugador.telefonoTutor),
  }

  const fecha = jugador.fechaNacimiento
  if (!fecha) errores.fechaNacimiento = 'La fecha de nacimiento es obligatoria'
  else if (!fechaValida(fecha)) errores.fechaNacimiento = 'La fecha de nacimiento no existe'
  else if (new Date(`${fecha}T00:00:00Z`) >= new Date()) errores.fechaNacimiento = 'La fecha de nacimiento no puede ser futura'
  else if (categoria) {
    const anio = Number(fecha.slice(0, 4))
    if (anio < categoria.anioNacimientoDesde || anio > categoria.anioNacimientoHasta) {
      errores.fechaNacimiento = `La categoría ${categoria.nombre} admite nacidos entre ${categoria.anioNacimientoDesde} y ${categoria.anioNacimientoHasta}`
    }
  }

  const curp = (jugador.curp ?? '').trim().toUpperCase()
  if (!curp) errores.curp = 'La CURP es obligatoria'
  else if (!CURP.test(curp)) errores.curp = 'La CURP no tiene un formato válido'
  else if (fechaValida(fecha) && curp.slice(4, 10) !== fecha.slice(2, 4) + fecha.slice(5, 7) + fecha.slice(8, 10)) {
    errores.curp = 'La fecha de la CURP no coincide con la fecha de nacimiento'
  }

  const camiseta = `${jugador.numeroCamiseta ?? ''}`.trim()
  if (camiseta && (!/^\d{1,2}$/.test(camiseta) || Number(camiseta) > 99)) {
    errores.numeroCamiseta = 'El número de camiseta va de 0 a 99'
  }

  return soloErrores(errores)
}

/** Cuerpo que espera la API a partir de lo capturado en el formulario. */
export function cuerpoJugador(jugador) {
  const camiseta = `${jugador.numeroCamiseta ?? ''}`.trim()
  return {
    nombres: jugador.nombres.trim(),
    apellidos: jugador.apellidos.trim(),
    fechaNacimiento: jugador.fechaNacimiento,
    curp: jugador.curp.trim().toUpperCase(),
    nombreTutor: jugador.nombreTutor.trim(),
    telefonoTutor: jugador.telefonoTutor,
    numeroCamiseta: camiseta === '' ? null : Number(camiseta),
  }
}
