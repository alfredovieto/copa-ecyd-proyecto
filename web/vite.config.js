import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite sirve y compila la SPA; Vitest reutiliza esta misma configuración.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.{js,jsx}'],
    css: false,
    restoreMocks: true,
  },
})
