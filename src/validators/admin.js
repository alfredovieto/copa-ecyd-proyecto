const { z } = require('zod')
const { ESTADOS } = require('../utils/maquinaEstados')

const esquemaTransicion = z.object({
  a: z.enum(ESTADOS, { error: `"a" debe ser uno de: ${ESTADOS.join(', ')}` }),
  motivo: z.string().trim().max(500).optional(),
})

const esquemaRevisionDocumento = z.object({
  estado: z.enum(['aprobado', 'rechazado'], { error: 'estado debe ser "aprobado" o "rechazado"' }),
  motivoRechazo: z
    .enum(['ilegible', 'no_corresponde', 'incompleto', 'sin_firma', 'foto_no_valida', 'otro'], {
      error: 'motivoRechazo debe ser ilegible, no_corresponde, incompleto, sin_firma, foto_no_valida u otro',
    })
    .optional(),
  comentarioRechazo: z.string().trim().max(500).optional(),
})

const esquemaFiltros = z.object({
  estado: z.enum(ESTADOS).optional(),
  categoria: z.string().trim().toUpperCase().max(20).optional(),
})

module.exports = { esquemaTransicion, esquemaRevisionDocumento, esquemaFiltros }
