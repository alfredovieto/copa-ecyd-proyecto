const { z } = require('zod')

// Mensajes accionables y sin problemas de género: "Escribe el nombre del equipo", "Máximo 80 caracteres".
const texto = (campo, max = 120) => {
  const falta = `Escribe ${campo.charAt(0).toLowerCase()}${campo.slice(1)}`
  return z
    .string({ error: falta })
    .trim()
    .min(1, falta)
    .max(max, `Máximo ${max} caracteres`)
}

// Teléfono de 10 dígitos; se aceptan espacios, guiones y paréntesis al capturarlo.
const telefono = z
  .string({ error: 'El teléfono es obligatorio' })
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^\d{10}$/.test(v), 'El teléfono debe tener 10 dígitos')

const adulto = z.object({
  nombreCompleto: texto('El nombre completo'),
  email: z.string({ error: 'El correo es obligatorio' }).trim().toLowerCase().email('Correo inválido'),
  telefono,
})

const esquemaCrearInscripcion = z.object({
  equipo: z.object({
    nombre: texto('El nombre del equipo', 80),
    institucion: texto('La institución'),
    ciudad: texto('La ciudad', 80),
    categoriaId: z.string({ error: 'La categoría es obligatoria' }).uuid('Categoría inválida'),
  }),
  responsable: adulto,
  // BR-TEAM-02: si no se envía DT, el responsable también es el DT
  dt: adulto.optional(),
})

const esquemaEnviar = z.object({
  aceptaReglamento: z.literal(true, { error: 'Debes aceptar el reglamento para enviar la inscripción' }),
  versionReglamento: z.string().trim().min(1).max(60).default('reglamento-2027-v1'),
})

// BR-ACC-02: el código es de 43 caracteres base64url; se acepta con espacios alrededor al pegarlo.
const esquemaAcceso = z.object({
  codigo: z
    .string({ error: 'Escribe tu código de acceso' })
    .trim()
    .min(1, 'Escribe tu código de acceso')
    .max(100, 'El código de acceso no es válido'),
})

module.exports = { esquemaCrearInscripcion, esquemaEnviar, esquemaAcceso, adulto, telefono, texto }
