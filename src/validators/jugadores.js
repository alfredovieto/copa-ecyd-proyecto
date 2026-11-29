const { z } = require('zod')
const { texto, telefono } = require('./inscripciones')

const fechaValida = (valor) => {
  const fecha = new Date(`${valor}T00:00:00Z`)
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
}

const esquemaJugador = z.object({
  nombres: texto('El nombre', 80),
  apellidos: texto('Los apellidos', 80),
  fechaNacimiento: z
    .string({ error: 'La fecha de nacimiento es obligatoria' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato AAAA-MM-DD')
    .refine(fechaValida, 'La fecha de nacimiento no existe')
    .refine((v) => new Date(`${v}T00:00:00Z`) < new Date(), 'La fecha de nacimiento no puede ser futura'),
  curp: z
    .string({ error: 'La CURP es obligatoria' })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/, 'La CURP no tiene un formato válido'),
  nombreTutor: texto('El nombre del padre, madre o tutor'),
  telefonoTutor: telefono,
  numeroCamiseta: z.number().int().min(0).max(99, 'El número de camiseta va de 0 a 99').nullable().optional(),
})

const esquemaTipoDocumento = z.object({
  tipo: z.enum(['acta_nacimiento', 'curp', 'foto', 'responsiva'], {
    error: 'tipo debe ser acta_nacimiento, curp, foto o responsiva',
  }),
})

module.exports = { esquemaJugador, esquemaTipoDocumento }
