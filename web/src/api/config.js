// URL base de la API. Vite inyecta VITE_API_URL al compilar (local: .env, producción: Vercel).
const valor = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const API_URL = valor.replace(/\/+$/, '')
