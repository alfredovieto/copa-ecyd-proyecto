const { z } = require('zod')

const esquemaLogin = z.object({
  email: z.string({ error: 'El correo es obligatorio' }).trim().toLowerCase().email('Correo inválido'),
  password: z.string({ error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria'),
})

module.exports = { esquemaLogin }
