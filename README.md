# Copa ECYD — Plataforma de inscripciones

[![CI](https://github.com/alfredovieto/copa-ecyd-proyecto/actions/workflows/ci.yml/badge.svg)](https://github.com/alfredovieto/copa-ecyd-proyecto/actions/workflows/ci.yml)

Plataforma para la inscripción de equipos a la Copa ECYD Mérida: registro de equipos,
jugadores y documentos, envío de la inscripción y revisión administrativa. Incluye la API REST
y el sitio web (inscripción para responsables y panel del comité).

Proyecto final de **Ingeniería de Software I** — Universidad Anáhuac Mayab.

**Sitio web:** https://copa-ecyd-proyecto.vercel.app · panel del comité: [`/panel`](https://copa-ecyd-proyecto.vercel.app/panel)
**API pública:** https://copa-ecyd-api.onrender.com/api · comprobación: [`/api/health`](https://copa-ecyd-api.onrender.com/api/health)

El contexto completo del producto (usuarios, reglas de negocio, modelo de datos y
endpoints) está en [`PROYECTO.md`](PROYECTO.md).

## Stack

- **API:** Node.js · Express 5 · PostgreSQL (Supabase) con `pg` y migraciones SQL · Jest + Supertest · Render
- **Frontend (`web/`):** React + Vite · React Router · Vitest + Testing Library + MSW · Vercel

## Cómo correrlo en local

Requisitos: Node.js 20 o superior.

```bash
npm install
cp .env.example .env     # y llena los valores
npm run db:migrate       # crea las tablas en la base
npm run db:seed          # carga datos ficticios de demostración
npm run dev              # servidor con recarga automática
```

La API queda en `http://localhost:5000/api`. Comprobación rápida:

```bash
curl http://localhost:5000/api/health
```

### Frontend

En otra terminal, con la API corriendo:

```bash
cd web
npm install
cp .env.example .env     # VITE_API_URL apunta a la API local
npm run dev              # http://localhost:5173
```

Scripts del frontend (dentro de `web/`): `npm run dev`, `npm test`, `npm run lint`, `npm run build`.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga automática (nodemon) |
| `npm start` | Servidor en modo normal |
| `npm test` | Todas las pruebas (unitarias e integración; necesita `DATABASE_URL_TEST`) |
| `npm run test:unit` | Solo pruebas unitarias (sin base de datos, segundos) |
| `npm run test:integration` | Solo pruebas de integración |
| `npm run db:migrate` | Aplica las migraciones pendientes de `db/migraciones/` |
| `npm run db:seed` | Carga datos ficticios (`-- --reset` para vaciar y volver a cargar) |
| `npm run db:demo` | Vacía la base y carga la demo completa: 10 equipos por categoría en todos los estados, con documentos ficticios en el bucket |
| `npm run storage:probar` | Comprueba la conexión con el bucket privado de Supabase Storage |
| `npm run postman:local` / `postman:render` | Corre la colección de Postman con Newman (local o Render) |
| `npm run e2e:limpiar` | Borra los datos que dejan las pruebas E2E (equipos `E2E …` y sus archivos) |

## Pruebas e integración continua

- **Antes de cada `git push`** el hook de husky corre las pruebas unitarias del backend
  (`npm run test:unit`) y las del frontend (`npm --prefix web test`).
- **En cada push a `main`**, GitHub Actions corre dos jobs (`.github/workflows/ci.yml`):
  - **Backend:** la suite completa —unitarias e integración— contra un PostgreSQL propio
    del runner. No usa la base de Supabase.
  - **Frontend:** lint, pruebas de componentes y build de producción de `web/`.
- Las pruebas de integración recrean un esquema aislado (`test`) en cada corrida.

### Pruebas de punta a punta (E2E)

`web/e2e/` tiene pruebas con Playwright que usan un navegador real contra la API real:

- **Sitio público** a 360 px y 1280 px: cada página carga sin errores, sin scroll horizontal y sin
  fallas de accesibilidad WCAG 2.1 AA (revisión automática con axe); navegación con teclado.
- **Flujo completo** con datos ficticios: el responsable registra un equipo desde el celular, agrega
  jugadores (y se rechaza uno fuera de categoría), sube los documentos, envía y paga; Registro revisa
  los 9 documentos y aprueba; Coordinación solo consulta; el responsable ve su inscripción aprobada.

```bash
cd web
npx playwright install chromium   # solo la primera vez
npm run e2e:prod                  # contra el sitio publicado (Vercel + Render)
npm run e2e                       # contra el sitio y la API locales
```

Usa la contraseña de los usuarios demo (`SEED_ADMIN_PASSWORD`) del `.env` de la raíz. Todo lo que crea
lleva el prefijo `E2E ` y se borra al empezar y al terminar (`npm run e2e:limpiar` en la raíz: base y
bucket), así que la base queda solo con el seed. Las capturas de la corrida en producción se guardan en
`docs/evidencias/e2e-produccion/`. No corre en CI porque necesita la API desplegada.

## Estructura

```text
db/
├── migraciones/     # esquema de la base en SQL versionado
├── migrar.js        # aplica las migraciones pendientes
├── seed.js          # datos ficticios de demostración (db:seed y db:demo)
├── datosDemo.js     # equipos, nombres y escenarios inventados de la demo
└── archivosFicticios.js # PDF y fotos de silueta con la leyenda FICTICIO
src/
├── app.js           # configuración de Express (la importan las pruebas)
├── server.js        # arranque del servidor
├── config/          # variables de entorno y pool de conexiones
├── routes/          # definición de rutas
├── controllers/     # entrada y salida HTTP
├── services/        # reglas de negocio
├── middleware/      # autenticación, validación y manejo de errores
└── utils/           # utilidades puras
tests/
├── setup/           # recrea el esquema de pruebas
├── unit/
└── integration/
web/                 # frontend (React + Vite), desplegado en Vercel
├── src/
│   ├── api/         # cliente HTTP, sesión y errores de la API
│   ├── components/  # layout y componentes reutilizables (inscripción, formularios)
│   ├── pages/       # páginas públicas y del responsable
│   ├── panel/       # panel del comité (login, lista, detalle, revisión, resumen)
│   ├── contenido/   # textos y datos fijos del sitio
│   ├── hooks/ utils/ # lógica reutilizable (edición activa, formatos, validación)
│   ├── styles/      # tokens del design system, base y layout
│   └── routes.jsx   # rutas de la aplicación
├── tests/           # pruebas de componentes (Vitest + Testing Library + MSW)
└── vercel.json      # rutas de la SPA, caché y encabezados de seguridad
```

## Demo con Postman

La carpeta `postman/` trae la colección del demo (`copa-ecyd.postman_collection.json`), dos entornos
(`local` y `render`) y archivos ficticios para subir como documentos (`postman/archivos/`).

1. Importa la colección y los dos entornos en Postman.
2. En el entorno, llena `passwordDemo` con la contraseña de los usuarios demo (`SEED_ADMIN_PASSWORD`).
3. En Postman → *Settings → General → Working directory*, elige la raíz de este repositorio
   (para que encuentre `postman/archivos/…`).
4. Con el seed cargado (`npm run db:seed -- --reset` o `npm run db:demo`), corre la colección completa con el **Runner**.

Recorre el flujo de punta a punta —inscripción, jugadores, documentos, envío, pago, revisión,
aprobación y dashboard— y prueba un caso de error por cada regla de negocio (52 requests,
más de 100 verificaciones). Se puede repetir sin reiniciar la base: cada corrida crea un equipo nuevo
(`E2E Postman …`) que se borra, con sus archivos, con `npm run e2e:limpiar`.

También se puede correr desde la terminal con Newman (el runner de línea de comandos de Postman),
con la contraseña tomada del `.env`:

```bash
npm run postman:local     # contra la API local
npm run postman:render    # contra la API en Render
```

## Documentos

Los documentos (acta, CURP, foto, responsiva e identificación del DT) se guardan en el bucket
**privado** `documentos` de Supabase Storage. La API valida el tipo por contenido (PDF, JPG o PNG)
y un máximo de 10 MB. El panel los consulta con URLs firmadas que expiran en 5 minutos.
En las pruebas automatizadas se usa un almacenamiento en memoria.

## Despliegue

```text
Navegador ──► Vercel (web/, sitio estático) ──► Render (API Express) ──► Supabase (PostgreSQL + Storage privado)
```

Los dos servicios se despliegan solos con cada push a `main`, después de que CI pasa en GitHub.

### API (Render)

La API se despliega en Render como *Web Service* a partir de `render.yaml` (Blueprint):

- **Build:** `npm ci --omit=dev --ignore-scripts && npm run db:migrate` (solo dependencias de
  producción; aplica las migraciones pendientes antes de arrancar).
- **Start:** `npm start` · **Health check:** `/api/health` · **Región:** Oregon (igual que Supabase).
- **Auto-deploy:** cada push a `main`; los cambios que solo tocan `web/` no redespliegan la API.
- **CORS:** `CORS_ORIGIN` solo acepta el sitio de Vercel y `http://localhost:5173` (lista separada por comas).
- Las variables secretas (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
  se capturan en el panel de Render; `JWT_SECRET` lo genera Render.
- El plan gratuito se duerme tras un rato sin tráfico: la primera petición tarda unos segundos.
  El sitio avisa al usuario mientras la API despierta.

### Frontend (Vercel)

- Proyecto de Vercel conectado al repositorio con **Root Directory** `web` y el preset **Vite**
  (`npm run build`, salida `dist/`).
- **Variable de entorno:** `VITE_API_URL=https://copa-ecyd-api.onrender.com/api`. Es pública
  (queda dentro del JavaScript del sitio): nunca se ponen secretos con prefijo `VITE_`.
- `web/vercel.json` redirige todas las rutas a `index.html` (para que `/panel` o `/mi-inscripcion`
  funcionen al recargar), cachea los assets con hash y agrega encabezados de seguridad.
- Los commits que no tocan `web/` no generan un despliegue nuevo del sitio.

## Formato de errores

Todas las respuestas de error tienen la misma forma:

```json
{ "error": { "codigo": "RUTA_NO_ENCONTRADA", "mensaje": "No existe GET /api/no-existe" } }
```
