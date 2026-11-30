import { test, expect } from '@playwright/test'
import { PANEL, PREFIJO_EQUIPO } from './entorno.js'
import { ARCHIVOS, capturar, desbordeHorizontal, entrarAlPanel, esperarCarga, fallasAccesibilidad, vigilarConsola } from './utilidades.js'

/**
 * Flujo completo con datos ficticios, como lo haría un responsable desde el celular y el comité
 * desde la computadora: registro → jugadores → documentos → envío → pago → revisión → aprobación.
 * Todo lo que se crea lleva el prefijo "E2E " y se borra al terminar (e2e/terminar.js).
 */
test.describe.configure({ mode: 'serial' })

const sello = Date.now().toString(36).slice(-5).toUpperCase()
const EQUIPO = `${PREFIJO_EQUIPO}Halcones ${sello}`
const RESPONSABLE = 'Responsable Ficticio'

/** CURP ficticia con formato válido y la fecha de nacimiento correcta. */
const curp = (fecha, letra) => `EEDE${fecha.slice(2, 4)}${fecha.slice(5, 7)}${fecha.slice(8, 10)}HYNXX${letra}0${Date.now() % 10}`
const JUGADORES = [
  { nombres: 'Ana', apellidos: 'Prueba E2E', fecha: '2015-03-14', letra: sello[0].replace(/\d/, 'A') },
  { nombres: 'Luis', apellidos: 'Prueba E2E', fecha: '2016-07-02', letra: sello[1].replace(/\d/, 'B') },
]
const DOCUMENTOS = [
  ['acta de nacimiento', ARCHIVOS.pdf],
  ['curp', ARCHIVOS.pdf],
  ['fotografía', ARCHIVOS.png],
  ['carta responsiva', ARCHIVOS.pdf],
]

let codigo
let idInscripcion

async function entrarConCodigo(page) {
  await page.goto('/mi-inscripcion')
  await page.getByRole('textbox', { name: 'Código de acceso' }).fill(codigo)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(EQUIPO)
}

test.describe('Responsable (celular, 360 px)', () => {
  test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })

  test('registra al equipo y recibe su código de acceso', async ({ page }) => {
    const errores = vigilarConsola(page)
    await page.goto('/inscripcion')
    await esperarCarga(page)

    await page.getByLabel('Nombre del equipo').fill(EQUIPO)
    await page.getByLabel('Institución o colegio').fill('Colegio Ficticio')
    await page.getByText('Sub-12 Varonil').click()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await page.getByLabel('Nombre completo').fill(RESPONSABLE)
    await page.getByLabel('Correo electrónico').fill(`e2e.${sello.toLowerCase()}@demo.local`)
    await page.getByLabel('Teléfono').fill('9990000000')
    await page.getByRole('button', { name: 'Registrar equipo' }).click()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`¡${EQUIPO} quedó registrado!`)
    codigo = (await page.locator('.codigo-acceso__valor').innerText()).trim()
    expect(codigo.length).toBeGreaterThan(10)
    await capturar(page, '02-responsable-codigo-360')
    expect(errores).toEqual([])
  })

  test('agrega jugadores (rechaza uno fuera de categoría) y sube sus documentos', async ({ page }) => {
    await entrarConCodigo(page)

    // Regla de negocio: Sub-12 admite nacidos en 2015–2016
    await page.getByRole('button', { name: 'Agregar jugador' }).click()
    let formulario = page.getByRole('form', { name: 'Agregar jugador' })
    await formulario.getByLabel('Nombre(s)').fill('Mario')
    await formulario.getByLabel('Apellidos').fill('Fuera De Edad')
    await formulario.getByLabel('Fecha de nacimiento').fill('2012-05-05')
    await formulario.getByLabel('CURP', { exact: false }).first().fill(curp('2012-05-05', 'Z'))
    await formulario.getByLabel('Padre, madre o tutor').fill('Tutor Ficticio')
    await formulario.getByLabel('Teléfono del tutor').fill('9990000001')
    await formulario.getByRole('button', { name: 'Agregar jugador' }).click()
    await expect(formulario.getByText(/admite nacidos entre 2015 y 2016/)).toBeVisible()
    await capturar(page, '03-responsable-error-edad-360')
    await formulario.getByRole('button', { name: /Cancelar/ }).click()

    for (const j of JUGADORES) {
      await page.getByRole('button', { name: 'Agregar jugador' }).click()
      formulario = page.getByRole('form', { name: 'Agregar jugador' })
      await formulario.getByLabel('Nombre(s)').fill(j.nombres)
      await formulario.getByLabel('Apellidos').fill(j.apellidos)
      await formulario.getByLabel('Fecha de nacimiento').fill(j.fecha)
      await formulario.getByLabel('CURP', { exact: false }).first().fill(curp(j.fecha, j.letra))
      await formulario.getByLabel('Padre, madre o tutor').fill('Tutor Ficticio')
      await formulario.getByLabel('Teléfono del tutor').fill('9990000002')
      await formulario.getByRole('button', { name: 'Agregar jugador' }).click()
      await expect(formulario).toHaveCount(0)

      const nombre = `${j.nombres} ${j.apellidos}`
      for (const [documento, ruta] of DOCUMENTOS) {
        await page.getByLabel(`Subir ${documento} de ${nombre}`).setInputFiles(ruta)
        // Al terminar la subida, el botón cambia a "Reemplazar"
        await expect(page.getByLabel(`Reemplazar ${documento} de ${nombre}`)).toBeEnabled()
      }
    }
    await page.getByLabel(`Subir identificación oficial del dt de ${RESPONSABLE}`).setInputFiles(ARCHIVOS.pdf)
    await expect(page.getByLabel(`Reemplazar identificación oficial del dt de ${RESPONSABLE}`)).toBeEnabled()

    await expect(page.getByText('Falta subirlo')).toHaveCount(0)
    expect(await desbordeHorizontal(page), 'scroll horizontal').toBeLessThanOrEqual(0)
    await capturar(page, '04-responsable-documentos-360')
  })

  test('envía la inscripción y paga (simulado)', async ({ page }) => {
    await entrarConCodigo(page)

    const envio = page.getByRole('region', { name: 'Enviar la inscripción' })
    await envio.getByRole('checkbox').check()
    await envio.getByRole('button', { name: 'Enviar inscripción' }).click()
    await expect(page.getByText('Enviada').first()).toBeVisible()

    await page.getByRole('button', { name: 'Pagar (simulado)' }).click()
    await expect(page.getByText('Pago recibido')).toBeVisible()
    expect(await fallasAccesibilidad(page)).toEqual([])
    await capturar(page, '05-responsable-enviada-y-pagada-360')
  })
})

test.describe('Comité (computadora, 1280 px)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test.skip(!PANEL.password, 'Falta SEED_ADMIN_PASSWORD en el .env de la raíz')

  test('Registro revisa los 9 documentos y aprueba la inscripción', async ({ page }) => {
    const errores = vigilarConsola(page)
    await entrarAlPanel(page, 'registro')

    await page.getByRole('link', { name: 'Inscripciones' }).click()
    await esperarCarga(page)
    await page.getByRole('link', { name: EQUIPO }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(EQUIPO)
    idInscripcion = page.url().split('/').pop()

    const aprobar = page.getByRole('button', { name: /^Aprobar (?!inscripción)/ })
    await expect(aprobar).toHaveCount(9)
    while ((await aprobar.count()) > 0) {
      const antes = await aprobar.count()
      await aprobar.first().click()
      await expect(aprobar).toHaveCount(antes - 1)
    }

    await page.getByRole('button', { name: 'Iniciar revisión' }).click()
    await page.getByRole('button', { name: /^Sí, iniciar revisión/ }).click()
    await expect(page.getByRole('button', { name: 'Aprobar inscripción' })).toBeVisible()

    await page.getByRole('button', { name: 'Aprobar inscripción' }).click()
    await page.getByRole('button', { name: /^Sí, aprobar inscripción/ }).click()
    await expect(page.getByText('Aprobada').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Aprobar inscripción' })).toHaveCount(0)

    expect(await fallasAccesibilidad(page)).toEqual([])
    await capturar(page, '06-panel-inscripcion-aprobada-1280')
    expect(errores).toEqual([])
  })

  test('el resumen muestra la edición por estado y categoría', async ({ page }) => {
    await entrarAlPanel(page, 'registro')
    await page.getByRole('link', { name: 'Resumen' }).click()
    await esperarCarga(page)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Resumen')
    expect(await fallasAccesibilidad(page)).toEqual([])
    await capturar(page, '07-panel-resumen-1280')
  })

  test('Coordinación solo consulta: no abre documentos ni decide', async ({ page }) => {
    await entrarAlPanel(page, 'coordinacion')
    await page.goto(`/panel/inscripciones/${idInscripcion}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(EQUIPO)

    // Solo lectura: ve el estado de cada documento, pero no puede abrir archivos ni decidir
    await expect(page.getByRole('list', { name: `Documentos de ${JUGADORES[0].nombres} ${JUGADORES[0].apellidos}` })).toBeVisible()
    await expect(page.getByText('No hay acciones disponibles para tu rol')).toBeVisible()
    await expect(page.getByRole('button', { name: /^(Ver|Aprobar|Rechazar) / })).toHaveCount(0)
  })
})

test.describe('Responsable después de la decisión', () => {
  test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })

  test('ve su inscripción aprobada y ya no puede editarla', async ({ page }) => {
    test.skip(!idInscripcion, 'Depende de la aprobación en el panel')
    await entrarConCodigo(page)

    await expect(page.getByText('Aprobada').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Agregar jugador' })).toHaveCount(0)
    await capturar(page, '08-responsable-aprobada-360')
  })
})
