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
    JWT_SECRET: textoOpcional,
    JWT_EXPIRES_IN: z.string().default('8h'),
    LOGIN_MAX_INTENTOS: z.coerce.number().int().positive().default(10),
    ACCESO_MAX_INTENTOS: z.coerce.number().int().positive().default(20),
    SUPABASE_URL: textoOpcional,
    SUPABASE_SERVICE_ROLE_KEY: textoOpcional,
    SUPABASE_BUCKET: z.string().default('documentos'),
  })
  .transform((valores) => ({
    ...valores,
    // En pruebas se permite un secreto fijo para no depender del .env
    JWT_SECRET:
      valores.JWT_SECRET ?? (valores.NODE_ENV === 'test' ? 'secreto-solo-para-pruebas-automatizadas-0000' : undefined),
  }))
  .superRefine((valores, ctx) => {
    if (valores.NODE_ENV === 'production' && !valores.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'es obligatoria en producción' })
    }
    if (valores.NODE_ENV === 'production' && (!valores.SUPABASE_URL || !valores.SUPABASE_SERVICE_ROLE_KEY)) {
      ctx.addIssue({ code: 'custom', path: ['SUPABASE_SERVICE_ROLE_KEY'], message: 'Storage es obligatorio en producción' })
    }
    if (!valores.JWT_SECRET || valores.JWT_SECRET.length < 32) {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'es obligatoria y debe tener al menos 32 caracteres' })
    }
  })

const resultado = esquema.safeParse(process.env)

if (!resultado.success) {
  const faltantes = resultado.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
  console.error(`Variables de entorno inválidas:\n${faltantes.join('\n')}`)
  process.exit(1)
}

module.exports = resultado.data
