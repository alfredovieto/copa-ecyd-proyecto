# Copa ECYD — API de inscripciones

API REST para la inscripción de equipos a la Copa ECYD Mérida: registro de equipos,
jugadores y documentos, envío de la inscripción y revisión administrativa.

Proyecto final de **Ingeniería de Software I** — Universidad Anáhuac Mayab.
El contexto completo del producto (usuarios, reglas de negocio, modelo de datos y
endpoints) está en [`PROYECTO.md`](PROYECTO.md).

## Stack

Node.js · Express 5 · PostgreSQL (Supabase) · Jest + Supertest · Render

## Cómo correrlo en local

Requisitos: Node.js 20 o superior.

```bash
npm install
cp .env.example .env     # y llena los valores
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
| `npm test` | Todas las pruebas (unitarias e integración) |
| `npm run test:unit` | Solo pruebas unitarias |
| `npm run test:integration` | Solo pruebas de integración |

Antes de cada `git push` se ejecuta `npm test` automáticamente (hook de husky).

## Estructura

```text
src/
├── app.js           # configuración de Express (la importan las pruebas)
├── server.js        # arranque del servidor
├── config/          # variables de entorno validadas
├── routes/          # definición de rutas
├── controllers/     # entrada y salida HTTP
├── services/        # reglas de negocio
├── middleware/      # autenticación, validación y manejo de errores
└── utils/           # utilidades puras
tests/
├── unit/
└── integration/
```

## Formato de errores

Todas las respuestas de error tienen la misma forma:

```json
{ "error": { "codigo": "RUTA_NO_ENCONTRADA", "mensaje": "No existe GET /api/no-existe" } }
```
