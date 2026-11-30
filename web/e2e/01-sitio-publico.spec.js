import { test, expect } from '@playwright/test'
import { capturar, desbordeHorizontal, esperarCarga, fallasAccesibilidad, vigilarConsola } from './utilidades.js'

// Cada página pública se revisa en celular (360 px) y en escritorio (1280 px)
const PAGINAS = [
  { nombre: 'inicio', ruta: '/', titulo: /Copa ECYD/ },
  { nombre: 'sede', ruta: '/sede', titulo: /Mérida/ },
  { nombre: 'inscripcion', ruta: '/inscripcion', titulo: /Inscribe a tu equipo/ },
  { nombre: 'mi-inscripcion', ruta: '/mi-inscripcion', titulo: /código de acceso/i },
  { nombre: 'panel-login', ruta: '/panel/login', titulo: /Iniciar sesión/ },
  { nombre: 'no-encontrada', ruta: '/esta-pagina-no-existe', titulo: /Página no encontrada/ },
]

for (const { ancho, alto } of [
  { ancho: 360, alto: 740 },
  { ancho: 1280, alto: 800 },
]) {
  test.describe(`Sitio público a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: alto } })

    for (const { nombre, ruta, titulo } of PAGINAS) {
      test(`${nombre}: carga sin errores, sin scroll horizontal y sin fallas WCAG AA`, async ({ page }) => {
        const errores = vigilarConsola(page)

        await page.goto(ruta)
        await esperarCarga(page)

        await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo)
        expect(await desbordeHorizontal(page), 'scroll horizontal').toBeLessThanOrEqual(0)
        expect(await fallasAccesibilidad(page)).toEqual([])
        expect(errores).toEqual([])
        if (['inicio', 'sede'].includes(nombre)) await capturar(page, `01-${nombre}-${ancho}`)
      })
    }
  })
}

test('inicio muestra las categorías de la edición que vienen de la API', async ({ page }) => {
  await page.goto('/')
  await esperarCarga(page)

  await expect(page.getByText('Sub-12 Varonil').first()).toBeVisible()
})

test('con teclado: el primer Tab lleva a "saltar al contenido" y el foco siempre se ve', async ({ page }) => {
  await page.goto('/')
  await esperarCarga(page)

  await page.keyboard.press('Tab')
  await expect(page.locator(':focus')).toHaveClass(/skip-link/)

  // Recorre los primeros elementos enfocables: cada uno debe mostrar un indicador de foco
  for (let i = 0; i < 8; i++) {
    const indicador = await page.evaluate(() => {
      const el = document.activeElement
      const estilo = getComputedStyle(el)
      return { visible: estilo.outlineStyle !== 'none' && parseFloat(estilo.outlineWidth) > 0, etiqueta: el.textContent.trim() }
    })
    expect(indicador.visible, `foco visible en "${indicador.etiqueta}"`).toBe(true)
    await page.keyboard.press('Tab')
  }
})
