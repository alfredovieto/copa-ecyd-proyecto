const path = require('node:path')
const dotenv = require('dotenv')
const { z } = require('zod')

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true })

const textoOpcional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined))

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CORS_ORIGIN: z.string().default('*'),
    DATABASE_URL: textoOpcional,
    DIRECT_URL: textoOpcional,
    DATABASE_URL_TEST: textoOpcional,
  })
  .superRefine((valores, ctx) => {
    if (valores.NODE_ENV === 'production' && !valores.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'es obligatoria en producción' })
    }
  })

const resultado = esquema.safeParse(process.env)

if (!resultado.success) {
  const faltantes = resultado.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
  console.error(`Variables de entorno inválidas:\n${faltantes.join('\n')}`)
  process.exit(1)
}

module.exports = resultado.data
