const { z } = require('zod')

const texto = (campo, max = 120) =>
  z
    .string({ error: `${campo} es obligatorio` })
    .trim()
    .min(1, `${campo} es obligatorio`)
    .max(max, `${campo} admite máximo ${max} caracteres`)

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

module.exports = { esquemaCrearInscripcion, esquemaEnviar, adulto, telefono, texto }
