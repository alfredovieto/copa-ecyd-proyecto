# PROYECTO.md — Copa ECYD: plataforma de inscripciones

Contexto del producto: qué es, para quién, reglas de negocio, modelo de datos y endpoints.

---

## 1. Qué es

La Copa ECYD Mérida es un torneo deportivo juvenil (≈170 equipos, ≈1,650 jugadores y
≈250 entrenadores por edición). Hoy la inscripción se hace con un sitio informativo,
formularios y hojas de cálculo. El resultado es información dispersa, estados poco
confiables, validación manual de documentos y no saber con certeza cuántos equipos están
realmente inscritos.

Esta plataforma concentra la **inscripción, la revisión de documentos, el pago y la
administración** en un solo sistema, con una base de datos como única fuente de verdad y
con auditoría de cada decisión.

### Dos contextos

| Contexto | Qué se construye |
|---|---|
| **Proyecto final de Ingeniería de Software I** (este repo) | **API REST** demostrable con Postman y **sitio web** (inscripción y panel) publicado en Vercel |
| Proyecto real de V-Solutions (después) | Contenido editorial del sitio, pagos con Stripe, correos, enlace mágico. Queda como evolución a largo plazo |

Todo lo que está fuera del alcance de la clase (§3.2) se documenta como evolución, no se
programa.

---

## 2. Usuarios

| Usuario | Qué hace | Cómo accede a la API |
|---|---|---|
| **Responsable de la inscripción** | Registra el equipo, el DT y los jugadores; sube documentos; envía la inscripción; consulta el estado | Código de acceso de la inscripción (`X-Codigo-Acceso`), sin cuenta |
| **DT** (director técnico) | Persona a cargo deportivo del equipo. Puede ser la misma persona que el responsable | No accede; solo se registran sus datos y su identificación |
| **Registro** | Revisa documentos; aprueba, rechaza o pide correcciones | JWT, rol `registro` |
| **Coordinación / Presidencia** | Consulta el estado global (dashboard) | JWT, rol `coordinacion` (solo lectura) |
| **Finanzas** | Consulta pagos y marca cortesías | JWT, rol `finanzas` |
| **Administrador técnico** | Todo lo anterior, más ediciones y categorías | JWT, rol `admin_tecnico` |

### Permisos por rol (panel)

| Acción | registro | coordinacion | finanzas | admin_tecnico |
|---|:-:|:-:|:-:|:-:|
| Ver inscripciones y detalle | ✅ | ✅ | ✅ | ✅ |
| Ver URL firmada de un documento | ✅ | — | — | ✅ |
| Revisar documentos | ✅ | — | — | ✅ |
| Transiciones de revisión | ✅ | — | — | ✅ |
| Cancelar aprobada / reabrir rechazada | — | — | — | ✅ |
| Marcar pago como cortesía | — | — | ✅ | ✅ |
| Dashboard | ✅ | ✅ | ✅ | ✅ |
| Bitácora de auditoría | — | ✅ | — | ✅ |
| Gestionar ediciones y categorías | — | — | — | ✅ |

---

## 3. Alcance

### 3.1 Dentro (lo que se programa)

- Consulta de la edición abierta y sus categorías.
- Creación de la inscripción: equipo + responsable + DT.
- Alta, edición y baja de jugadores, con validación de elegibilidad.
- Carga de documentos de jugador (4) y del DT (1) a Storage privado.
- Envío de la inscripción, con validación de que está completa.
- **Pago simulado** por equipo (sustituye a Stripe en el demo).
- Login del panel, autorización por rol.
- Revisión de documentos y transiciones de estado de la inscripción.
- Dashboard: inscripciones por categoría y por estado.
- Bitácora de auditoría.
- Multi-edición en el modelo (todo cuelga de una edición).
- **Sitio web (`web/`):** inicio con categorías y fechas, sede, inscripción guiada del
  responsable (equipo, jugadores, documentos desde el celular, envío y pago simulado) y panel
  del comité (lista con filtros, detalle, revisión de documentos, cambios de estado y resumen).

### 3.2 Fuera (se documenta como evolución)

Contenido editorial del sitio (noticias, galería, patrocinadores) · pagos reales con Stripe (tarjeta y SPEI, webhooks) · correos
transaccionales (Resend) · enlace mágico por correo para el responsable · captcha ·
exportación CSV · retención y anonimización automática de datos · app móvil · partidos,
resultados y tablas de posiciones · facturación.

---

## 4. Reglas de negocio

Cada regla tiene un ID estable. El código y las pruebas lo citan.

### 4.1 Principios

1. Una inscripción recién recibida **nunca** se asume aprobada.
2. **Pagar no es aprobar.** Un pago confirmado no valida documentos.
3. Las aprobaciones y rechazos solo se ejecutan en el backend, con rol válido.
4. Todo cambio de estado deja un evento de auditoría (actor, momento, estado previo, nuevo, motivo).
5. Todo pertenece a una edición. Categorías, edades, mínimos/máximos y precios son **datos de la edición**, no constantes del código.

### 4.2 Equipo

| ID | Regla |
|---|---|
| BR-TEAM-01 | Un equipo pertenece a una edición y a una categoría |
| BR-TEAM-02 | Exactamente un responsable y un DT; pueden ser la misma persona |
| BR-TEAM-03 | Único por edición + categoría + nombre normalizado (sin acentos, minúsculas, espacios simples) → `409` |
| BR-TEAM-04 | Para enviar, el número de jugadores debe estar entre `minJugadores` y `maxJugadores` de la categoría → `422` |
| BR-TEAM-08 | Obligatorios: nombre, institución, ciudad, categoría |

### 4.3 Jugador

| ID | Regla |
|---|---|
| BR-PLAYER-02 | El año de nacimiento debe estar entre `anioNacimientoDesde` y `anioNacimientoHasta` de la categoría → `422` |
| BR-PLAYER-03 | Único por edición + CURP: no puede estar en dos equipos de la misma edición → `409` |
| BR-PLAYER-04 | Documentos obligatorios: acta de nacimiento, CURP, foto y responsiva firmada por padre/madre/tutor |
| BR-PLAYER-05 | Un jugador está **completo** con sus campos y 4 documentos cargados; queda **aprobado** cuando los 4 están aprobados |
| BR-PLAYER-07 | La condición de menor de edad se calcula con la fecha de nacimiento; no se guarda |
| BR-PLAYER-09 | Obligatorios: nombres, apellidos, fecha de nacimiento, CURP, nombre y teléfono del tutor. Número de camiseta opcional |
| BR-PLAYER-10 | La fecha codificada en la CURP (posiciones 5–10, AAMMDD) debe coincidir con la fecha de nacimiento → `422` |
| BR-PLAYER-11 | No se pueden agregar más jugadores que el `maxJugadores` de la categoría → `422` (el mínimo se valida al enviar) |

### 4.4 Documentos

| ID | Regla |
|---|---|
| BR-DOC-02 | PDF, JPG o PNG, máximo 10 MB; la foto solo JPG/PNG. Se valida por contenido, no por extensión → `422` |
| BR-DOC-03 | Un documento rechazado puede volver a subirse; la carga nueva entra como `pendiente` y la anterior queda sustituida |
| BR-DOC-04 | El rechazo exige motivo: `ilegible`, `no_corresponde`, `incompleto`, `sin_firma`, `foto_no_valida`, `otro` (este con comentario) |
| BR-DOC-06 | Almacenamiento privado; acceso solo por URL firmada para el panel |
| BR-DOC-07 | El DT sube una identificación oficial |

### 4.5 Pago (simulado)

| ID | Regla |
|---|---|
| BR-PAY-03 | Un pago `pagado` no cambia por sí solo el estado de la inscripción |
| BR-PAY-07 | Sin pagos parciales. Una cortesía es estado `cortesia` con motivo obligatorio, nunca un `pagado` manual |
| BR-PAY-08 | Un pago por equipo; el monto se copia del precio de la categoría al crearlo |
| BR-PAY-09 | El pago se crea al enviar la inscripción y solo puede pagarse si la inscripción está `enviada`, `en_revision`, `cambios_solicitados` o `aprobada` |

### 4.6 Acceso del responsable

| ID | Regla |
|---|---|
| BR-ACC-01 | El código de acceso nunca da permisos del panel |
| BR-ACC-02 | El código es aleatorio (32 bytes), no adivinable; se guarda solo su hash SHA-256 y se muestra **una sola vez** al crear la inscripción |
| BR-ACC-05 | El código solo alcanza su propia inscripción |
| BR-ACC-06 | Para volver a entrar basta el código: la API lo busca por su hash y responde solo con el id y el estado de esa inscripción. Intentos limitados por IP (`ACCESO_MAX_INTENTOS`, 20 cada 15 min) |
| BR-ACC-07 | Se puede editar en `borrador`; en `cambios_solicitados`, solo jugadores y documentos. En otros estados, solo consulta → `409` |

### 4.7 Cierre

| ID | Regla |
|---|---|
| BR-CLOSE-01 | Después de `inscripcionesCierran` de la edición no se crean, editan ni envían inscripciones → `409 INSCRIPCIONES_CERRADAS` |

---

## 5. Máquina de estados de la inscripción

| Estado | Significado |
|---|---|
| `borrador` | Iniciada, incompleta |
| `enviada` | Enviada por el responsable; en cola de revisión |
| `en_revision` | Tomada por Registro |
| `cambios_solicitados` | El responsable debe corregir |
| `aprobada` | Validada |
| `rechazada` | No procede |
| `cancelada` | Retirada. Terminal |

```text
borrador            → enviada             responsable (inscripción completa, §5.1)
borrador            → cancelada           responsable
enviada             → en_revision         registro, admin_tecnico
enviada             → cambios_solicitados registro, admin_tecnico (motivo)
en_revision         → aprobada            registro, admin_tecnico (§5.2)
en_revision         → rechazada           registro, admin_tecnico (motivo)
en_revision         → cambios_solicitados registro, admin_tecnico (motivo)
cambios_solicitados → enviada             responsable
aprobada            → cambios_solicitados registro, admin_tecnico (motivo)
aprobada            → cancelada           admin_tecnico (motivo)
rechazada           → en_revision         admin_tecnico (motivo)
enviada | en_revision | cambios_solicitados → cancelada   responsable o admin_tecnico
```

- Una transición no listada no existe → `409 TRANSICION_INVALIDA`.
- `rechazada`, `cambios_solicitados` y las reaperturas exigen motivo → `400`.
- La tabla vive en un solo lugar: `src/utils/maquinaEstados.js`.

### 5.1 Para enviar (`borrador → enviada`)

1. Datos del equipo completos.
2. Responsable y DT registrados, con identificación del DT cargada.
3. Número de jugadores dentro del mínimo y máximo de la categoría.
4. Cada jugador con campos obligatorios y sus 4 documentos cargados.
5. Reglamento aceptado (`aceptaReglamento: true`, se guarda la versión y el momento).
6. Inscripciones abiertas en la edición.

Si falla alguno → `422 INSCRIPCION_INCOMPLETA` con la lista de lo que falta.

### 5.2 Para aprobar (`en_revision → aprobada`)

1. Todos los jugadores `aprobado`.
2. Identificación del DT `aprobado`.
3. Pago `pagado` o `cortesia`.

Si falla → `422 NO_APROBABLE` con la lista de lo que falta.

### 5.3 Estados de jugador, documento y pago

| Entidad | Estados |
|---|---|
| Jugador | `pendiente` · `aprobado` · `rechazado` · `cambios_solicitados` |
| Documento | `pendiente` · `aprobado` · `rechazado` |
| Pago | `pendiente` · `pagado` · `cortesia` |

Al revisar un documento, el service recalcula el estado del jugador (BR-PLAYER-05).

---

## 6. Modelo de datos

PostgreSQL. **Por qué relacional:** los datos son jerárquicos (edición → categoría → equipo
→ jugador → documento), con unicidades compuestas, llaves foráneas y transacciones
(cambio de estado + auditoría). La fuente de verdad del esquema son las migraciones SQL en
`db/migraciones/`; esta sección es el diseño.

```text
Edicion ──┬── Categoria ──── Equipo ──┬── Jugador ──── Documento
          │                           ├── MiembroEquipo ──── Adulto ──── Documento
          │                           └── Inscripcion ──── Pago
          │
Usuario (panel) ──── EventoAuditoria
```

| Entidad | Campos clave | Restricciones |
|---|---|---|
| `Edicion` | nombre, anio, estado (`borrador`/`abierta`/`cerrada`/`archivada`), inscripcionesAbren, inscripcionesCierran, fechaReferenciaEdad | `anio` único; abren < cierran |
| `Categoria` | edicionId, nombre, codigo, rama (`varonil`/`femenil`/`mixta`), anioNacimientoDesde, anioNacimientoHasta, minJugadores, maxJugadores, precioCentavos, moneda | único (edicionId, codigo); desde ≤ hasta; 0 < min ≤ max |
| `Equipo` | edicionId, categoriaId, nombre, nombreNormalizado (columna generada), institucion, ciudad | único (edicionId, categoriaId, nombreNormalizado) |
| `Adulto` | edicionId, nombreCompleto, email, emailNormalizado (columna generada), telefono | único (edicionId, emailNormalizado) |
| `MiembroEquipo` | equipoId, adultoId, rol (`responsable`/`dt`) | único (equipoId, rol) |
| `Jugador` | equipoId, edicionId, nombres, apellidos, fechaNacimiento, curp, nombreTutor, telefonoTutor, numeroCamiseta?, estado | único (edicionId, curp) |
| `Documento` | jugadorId? **o** adultoId?, edicionId, tipo (`acta_nacimiento`/`curp`/`foto`/`responsiva`/`identificacion_oficial`), rutaStorage, mimeType, tamanoBytes, estado, motivoRechazo?, comentarioRechazo?, revisadoPorId?, revisadoEn?, subidoEn, sustituidoEn? | un vigente por (dueño, tipo) donde `sustituidoEn` es nulo |
| `Inscripcion` | edicionId, equipoId, estado, codigoAccesoHash, aceptaReglamentoEn?, versionReglamento?, enviadaEn?, decididaEn?, decididaPorId?, motivoDecision? | único equipoId; `codigoAccesoHash` único |
| `Pago` | inscripcionId, montoCentavos, moneda, estado, pagadoEn?, motivoCortesia?, cortesiaPorId? | único inscripcionId; `cortesia` exige motivo |
| `Usuario` | nombre, email, passwordHash, rol (`admin_tecnico`/`registro`/`coordinacion`/`finanzas`), activo | email único |
| `EventoAuditoria` | actorTipo (`usuario`/`responsable`/`sistema`), actorUsuarioId?, accion, entidad, entidadId, estadoPrevio?, estadoNuevo?, motivo?, creadoEn | solo inserción; sin datos personales en claro |

Reglas transversales: ids `uuid`; dinero en centavos; un jugador solo se elimina mientras la
inscripción se puede editar; documentos sustituidos se conservan; la auditoría es de solo
inserción (lo impone un trigger); RLS activado en todas las tablas para bloquear la Data API
de Supabase, que esta plataforma no usa.

---

## 7. Endpoints

Prefijo `/api`. 🔓 público · 🔑 código de acceso (`X-Codigo-Acceso`) · 🛡️ JWT + rol.

### Sistema y catálogo

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/health` | 🔓 | Estado de la API y de la conexión a BD |
| GET | `/ediciones/activa` | 🔓 | Edición abierta con sus categorías |

### Responsable

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/inscripciones` | 🔓 | Crea equipo + responsable + DT + inscripción `borrador`. Devuelve `id` y `codigoAcceso` (una sola vez) |
| POST | `/inscripciones/acceso` | 🔓 | `{ "codigo": "…" }` → `{ id, estado }` de su inscripción, para entrar solo con el código (con límite de intentos) |
| GET | `/inscripciones/:id` | 🔑 | Estado y detalle de su inscripción, con lo que le falta |
| POST | `/inscripciones/:id/jugadores` | 🔑 | Agrega jugador (BR-PLAYER-02, 03) |
| PUT | `/inscripciones/:id/jugadores/:jugadorId` | 🔑 | Edita jugador (BR-ACC-07) |
| DELETE | `/inscripciones/:id/jugadores/:jugadorId` | 🔑 | Elimina al jugador (BR-ACC-07) |
| POST | `/inscripciones/:id/jugadores/:jugadorId/documentos` | 🔑 | Sube documento (`multipart`, campo `archivo` + `tipo`) |
| POST | `/inscripciones/:id/dt/documentos` | 🔑 | Sube identificación del DT |
| POST | `/inscripciones/:id/enviar` | 🔑 | `borrador`/`cambios_solicitados` → `enviada` (§5.1) |
| POST | `/inscripciones/:id/cancelar` | 🔑 | Cancela |
| POST | `/inscripciones/:id/pago/simular` | 🔑 | Simula pago exitoso → `pagado` (BR-PAY-09) |

### Panel

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/auth/login` | 🔓 | Devuelve JWT (con límite de intentos) |
| GET | `/auth/yo` | 🛡️ todos | Usuario actual |
| GET | `/admin/inscripciones?categoria=&estado=` | 🛡️ todos | Listado filtrable |
| GET | `/admin/inscripciones/:id` | 🛡️ todos | Detalle completo |
| POST | `/admin/inscripciones/:id/transicion` | 🛡️ registro, admin | `{ "a": "aprobada", "motivo": "…" }` |
| PATCH | `/admin/documentos/:id` | 🛡️ registro, admin | `{ "estado": "rechazado", "motivoRechazo": "ilegible" }` |
| GET | `/admin/documentos/:id/url` | 🛡️ registro, admin | URL firmada (5 min) |
| POST | `/admin/pagos/:id/cortesia` | 🛡️ finanzas, admin | Marca cortesía con motivo |
| GET | `/admin/dashboard` | 🛡️ todos | Conteo por categoría y estado; pendientes de revisión; pagos pendientes |
| GET | `/admin/auditoria` | 🛡️ coordinacion, admin | Bitácora paginada |
| POST/PUT | `/admin/ediciones`, `/admin/categorias` | 🛡️ admin | Configuración de la edición |

---

## 8. Requisitos no funcionales (versión de la clase)

| ID | Requisito | Cómo se verifica |
|---|---|---|
| RNF-01 | Seguridad: contraseñas con bcrypt, JWT con expiración, roles en servidor, documentos privados | Pruebas 401/403; bucket sin acceso público |
| RNF-02 | Privacidad de menores: datos mínimos, sin datos personales en logs, seed y demo ficticios (CURP `DEMO…`, correos `@demo.local`, documentos con leyenda FICTICIO) | Revisión de logs; prueba de integración de la demo |
| RNF-03 | Integridad: unicidades y transiciones impuestas en BD y en service | Pruebas 409 |
| RNF-04 | Trazabilidad: 100 % de los cambios de estado generan `EventoAuditoria` | Prueba de integración por transición |
| RNF-05 | Rendimiento: p95 < 1.5 s por petición con el volumen de una edición | Postman Runner sobre el seed |
| RNF-06 | Mantenibilidad: arquitectura por capas, pruebas automatizadas, migraciones versionadas | Estructura del repo + `npm test` |
| RNF-07 | Disponibilidad del demo: health check y despliegue automático | `/api/health` en Render |
| RNF-08 | Multi-edición: abrir una edición nueva es configuración, no código | Crear edición 2028 por API |
| RNF-09 | Usabilidad y accesibilidad del sitio: usable desde 360 px, navegable con teclado, contraste WCAG AA | Pruebas E2E con axe (WCAG 2.1 AA) a 360 y 1280 px; revisión en celular |

---

## 9. Entregables de la materia

**Entrega:** viernes 4 de diciembre de 2026, 7:00 p.m. Equipo de 2; ambos hablan en el video y ambos suben el PDF.

- PDF con portada e índice (estructura de la sección 5 de las instrucciones).
- Tablero de Jira con To Do / In Progress / Done (capturas tomadas durante el desarrollo).
- Video ≤ 10 min con PowerPoint, el demo del backend en Postman y el recorrido del sitio web.

### Guion del demo (Postman, contra Render)

1. `GET /health` y `GET /ediciones/activa`.
2. Crear inscripción → recibir código de acceso.
3. Agregar jugadores; mostrar el `422` por edad fuera de categoría y el `409` por CURP duplicada.
4. Subir documentos; mostrar el `422` por archivo inválido.
5. Enviar; mostrar el `422` con lo que falta, completar y enviar.
6. Simular pago.
7. Login de Registro; mostrar el `401` sin token y el `403` con rol `coordinacion`.
8. Revisar documentos, mover a `en_revision` y aprobar; mostrar el `409` por transición inválida.
9. Dashboard y bitácora de auditoría.
