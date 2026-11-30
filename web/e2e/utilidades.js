import path from 'node:path'
import { expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { CARPETA_CAPTURAS, PANEL, RAIZ_REPO } from './entorno.js'

/** Guarda una captura de página completa como evidencia. */
export const capturar = (page, nombre) =>
  page.screenshot({ path: path.join(CARPETA_CAPTURAS, `${nombre}.png`), fullPage: true })

/**
 * Junta los errores de JavaScript y de consola de la página. Se ignoran las respuestas 4xx
 * esperadas (el navegador las anota como "Failed to load resource").
 */
export function vigilarConsola(page) {
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errores.push(m.text())
  })
  return errores
}

/** Revisión automática WCAG 2.1 A/AA con axe. Devuelve "regla: n elementos" por cada falla. */
export async function fallasAccesibilidad(page) {
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return resultado.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(' ')})`)
}

/** Diferencia entre el ancho del documento y el de la ventana (> 0 = scroll horizontal). */
export const desbordeHorizontal = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

/** Espera a que la página termine de pedir datos a la API. */
export async function esperarCarga(page) {
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Cargando…')).toHaveCount(0)
}

/** Inicia sesión en el panel con un usuario demo. */
export async function entrarAlPanel(page, rol) {
  await page.goto('/panel/login')
  await page.getByLabel('Correo').fill(PANEL[rol])
  await page.getByLabel('Contraseña').fill(PANEL.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
}

/** Archivos ficticios de la demo (los mismos que usa la colección de Postman). */
export const ARCHIVOS = {
  pdf: path.join(RAIZ_REPO, 'postman/archivos/documento-demo.pdf'),
  png: path.join(RAIZ_REPO, 'postman/archivos/foto-demo.png'),
}
