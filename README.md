# Copa ECYD — API de inscripciones

[![CI](https://github.com/alfredovieto/copa-ecyd-proyecto/actions/workflows/ci.yml/badge.svg)](https://github.com/alfredovieto/copa-ecyd-proyecto/actions/workflows/ci.yml)

API REST para la inscripción de equipos a la Copa ECYD Mérida: registro de equipos,
jugadores y documentos, envío de la inscripción y revisión administrativa.

Proyecto final de **Ingeniería de Software I** — Universidad Anáhuac Mayab.
El contexto completo del producto (usuarios, reglas de negocio, modelo de datos y
endpoints) está en [`PROYECTO.md`](PROYECTO.md).

## Stack

Node.js · Express 5 · PostgreSQL (Supabase) con `pg` y migraciones SQL · Jest + Supertest · Render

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
| `npm run storage:probar` | Comprueba la conexión con el bucket privado de Supabase Storage |

## Pruebas e integración continua

- **Antes de cada `git push`** el hook de husky corre las pruebas unitarias (`npm run test:unit`).
- **En cada push a `main`**, GitHub Actions corre la suite completa —unitarias e integración—
  contra un PostgreSQL propio del runner (`.github/workflows/ci.yml`). No usa la base de Supabase.
- Las pruebas de integración recrean un esquema aislado (`test`) en cada corrida.

## Estructura

```text
db/
├── migraciones/     # esquema de la base en SQL versionado
├── migrar.js        # aplica las migraciones pendientes
└── seed.js          # datos ficticios de demostración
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
```

## Documentos

Los documentos (acta, CURP, foto, responsiva e identificación del DT) se guardan en el bucket
**privado** `documentos` de Supabase Storage. La API valida el tipo por contenido (PDF, JPG o PNG)
y un máximo de 10 MB. El panel los consulta con URLs firmadas que expiran en 5 minutos.
En las pruebas automatizadas se usa un almacenamiento en memoria.

## Formato de errores

Todas las respuestas de error tienen la misma forma:

```json
{ "error": { "codigo": "RUTA_NO_ENCONTRADA", "mensaje": "No existe GET /api/no-existe" } }
```
