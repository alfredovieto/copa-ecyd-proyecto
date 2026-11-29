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
