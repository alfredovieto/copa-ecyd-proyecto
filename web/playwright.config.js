import { defineConfig, devices } from '@playwright/test'
import { PRODUCCION, SITIO } from './e2e/entorno.js'

/**
 * Pruebas de punta a punta (navegador real contra la API real).
 *   npm run e2e        → sitio local (build + preview) contra la API local
 *   npm run e2e:prod   → sitio publicado en Vercel contra la API en Render
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e-resultados/artefactos',
  // Un solo navegador a la vez: el flujo crea datos reales y Render (plan gratuito) es lento
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: './e2e-resultados/reporte' }]],
  globalSetup: './e2e/preparar.js',
  globalTeardown: './e2e/terminar.js',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: SITIO,
    locale: 'es-MX',
    timezoneId: 'America/Merida',
    navigationTimeout: 90_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME } : {},
  },
  webServer: PRODUCCION
    ? undefined
    : { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: SITIO, reuseExistingServer: true, timeout: 120_000 },
})
