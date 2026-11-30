/**
 * Datos de demostración. TODOS son ficticios: los jugadores representan menores de edad,
 * así que nunca se cargan nombres, CURP ni teléfonos reales.
 *
 *   npm run db:seed            → carga los datos si la base está vacía
 *   npm run db:seed -- --reset → vacía las tablas y vuelve a cargar
 *   npm run db:demo            → igual que --reset, más 27 equipos de demostración:
 *                                10 por categoría en todos los estados, con documentos ficticios
 *
 * Cada documento tiene su archivo en el bucket (PDF o foto de silueta con la leyenda FICTICIO),
 * así que el panel los puede abrir. Con --reset también se borran los archivos de la carga anterior.
 */
const { randomUUID } = require('node:crypto')
const bcrypt = require('bcryptjs')
const db = require('../src/config/db')
const env = require('../src/config/env')
const storage = require('../src/config/storage')
const { generarCodigoAcceso, hashCodigoAcceso } = require('../src/utils/codigoAcceso')
const { pdfFicticio, fotoFicticia } = require('./archivosFicticios')
const DEMO = require('./datosDemo')

const TABLAS = [
  'eventos_auditoria', 'pagos', 'documentos', 'jugadores', 'inscripciones',
  'miembros_equipo', 'adultos', 'equipos', 'usuarios', 'categorias', 'ediciones',
]

const TIPOS_JUGADOR = ['acta_nacimiento', 'curp', 'foto', 'responsiva']
const TITULOS = {
  acta_nacimiento: 'Acta de nacimiento',
  curp: 'Constancia de CURP',
  responsiva: 'Carta responsiva',
  identificacion_oficial: 'Identificación oficial',
}
const VERSION_REGLAMENTO = 'reglamento-2027-v1'
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** CURP con formato válido pero inventada: siempre empieza con "DEMO". */
const curpFicticia = (fechaNacimiento, consecutivo, sexo = 'H') => {
  const [anio, mes, dia] = fechaNacimiento.split('-')
  const a = LETRAS[consecutivo % 26]
  const b = LETRAS[Math.floor(consecutivo / 26) % 26]
  return `DEMO${anio.slice(2)}${mes}${dia}${sexo}YN${a}${b}X0${consecutivo % 10}`
}

const dos = (n) => String(n).padStart(2, '0')
/** Momento en noviembre de 2026 (hora de Mérida): las inscripciones abrieron el 1 de noviembre. */
const enNoviembre = (dia, hora = 10) => new Date(`2026-11-${dos(dia)}T${dos(hora)}:00:00-06:00`)
const masHoras = (fecha, horas) => new Date(fecha.getTime() + horas * 3_600_000)

/** INSERT de varias filas en una sola consulta. */
const insertar = (c, tabla, columnas, filas) => {
  if (filas.length === 0) return null
  const params = []
  const valores = filas.map((fila) => `(${fila.map((v) => params.push(v) && `$${params.length}`).join(', ')})`)
  return db.consultar(`INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES ${valores.join(', ')}`, params, c)
}

/** Estado de cada documento de un jugador según el escenario de la inscripción. */
const documentosDelJugador = ({ docs, rechazo }, indice, total) => {
  const todos = (estado) => Object.fromEntries(TIPOS_JUGADOR.map((t) => [t, estado]))
  switch (docs) {
    case 'parcial':
      return indice < Math.ceil(total / 2) ? todos('pendiente') : { acta_nacimiento: 'pendiente', curp: 'pendiente' }
    case 'pendiente':
      return todos('pendiente')
    case 'aprobado':
      return todos('aprobado')
    case 'mixto':
      return todos(indice < Math.ceil(total * 0.6) ? 'aprobado' : 'pendiente')
    case 'rechazo':
      return indice === Math.min(1, total - 1) ? { ...todos('aprobado'), [rechazo.tipo]: 'rechazado' } : todos('aprobado')
    default:
      return {}
  }
}

const estadoJugador = (estados) => {
  const valores = Object.values(estados)
  if (valores.includes('rechazado')) return 'cambios_solicitados'
  if (valores.length === 4 && valores.every((e) => e === 'aprobado')) return 'aprobado'
  return 'pendiente'
}

/** Sube los archivos de pocos en pocos (el bucket de Supabase limita las conexiones). */
const subirArchivos = async (archivos, log) => {
  const enParalelo = 8
  for (let i = 0; i < archivos.length; i += enParalelo) {
    await Promise.all(archivos.slice(i, i + enParalelo).map((a) => storage.subir(a.ruta, a.contenido, a.mimeType)))
    if (archivos.length > 100 && (i / enParalelo) % 25 === 0) log(`  Subiendo documentos ficticios… ${i}/${archivos.length}`)
  }
}

const sembrar = async ({ reset = false, demo = false, silencioso = false } = {}) => {
  const log = (...m) => !silencioso && console.log(...m)
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!password) throw new Error('Falta SEED_ADMIN_PASSWORD en el .env')

  log(`Cargando en ${env.NODE_ENV === 'test' ? 'la base de pruebas (archivos en memoria)' : 'la base y el bucket de Supabase'}…`)

  // Archivos de la carga anterior: se borran del bucket después de vaciar la base
  const anteriores = reset ? (await db.consultar('SELECT ruta_storage FROM documentos')).map((d) => d.rutaStorage) : []
  const archivos = []

  const codigos = await db.transaccion(async (c) => {
    const q = (sql, params) => db.consultar(sql, params, c)
    const uno = async (sql, params) => (await q(sql, params))[0]

    if (reset) {
      await q(`TRUNCATE ${TABLAS.join(', ')} CASCADE`)
    } else {
      const { total } = await uno('SELECT count(*)::int AS total FROM ediciones')
      if (total > 0) throw new Error('La base ya tiene datos. Usa --reset para vaciarla y volver a sembrar.')
    }

    // ---------------------------------------------------------------- Edición y categorías
    const edicion = await uno(
      `INSERT INTO ediciones (nombre, anio, estado, inscripciones_abren, inscripciones_cierran, fecha_referencia_edad)
       VALUES ('Copa ECYD Mérida 2027', 2027, 'abierta', '2026-11-01T00:00:00-06:00', '2027-01-31T23:59:59-06:00', '2027-01-01')
       RETURNING id`,
    )

    const categorias = {}
    for (const [codigo, nombre, rama, desde, hasta, min, max, precio] of [
      ['SUB12V', 'Sub-12 Varonil', 'varonil', 2015, 2016, 2, 12, 150000], // mínimo 2: demo corto en Postman
      ['SUB15V', 'Sub-15 Varonil', 'varonil', 2012, 2014, 5, 14, 180000],
      ['SUB15F', 'Sub-15 Femenil', 'femenil', 2012, 2014, 5, 14, 180000],
    ]) {
      const fila = await uno(
        `INSERT INTO categorias (edicion_id, nombre, codigo, rama, anio_nacimiento_desde, anio_nacimiento_hasta,
                                 min_jugadores, max_jugadores, precio_centavos)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, anio_nacimiento_desde, anio_nacimiento_hasta, precio_centavos`,
        [edicion.id, nombre, codigo, rama, desde, hasta, min, max, precio],
      )
      categorias[codigo] = { ...fila, nombre, rama }
    }

    // ---------------------------------------------------------------- Usuarios del panel
    const hash = await bcrypt.hash(password, 10)
    const usuarios = {}
    for (const [rol, nombre] of [
      ['admin_tecnico', 'Admin Técnico Demo'],
      ['registro', 'Registro Demo'],
      ['coordinacion', 'Coordinación Demo'],
      ['finanzas', 'Finanzas Demo'],
    ]) {
      usuarios[rol] = await uno(
        `INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id`,
        [nombre, `${rol}@demo.local`, hash, rol],
      )
    }

    // ---------------------------------------------------------------- Inscripciones
    let consecutivo = 0
    let numeroInscripcion = 0
    const codigosGenerados = {}

    /** Archivo ficticio para un documento; devuelve los datos de la fila de `documentos`. */
    const archivoDocumento = (carpeta, tipo, lineas, semilla) => {
      const esFoto = tipo === 'foto'
      const contenido = esFoto ? fotoFicticia(semilla) : pdfFicticio({ titulo: TITULOS[tipo], lineas })
      const extension = esFoto ? 'png' : 'pdf'
      const mimeType = esFoto ? 'image/png' : 'application/pdf'
      const ruta = `${edicion.id}/${carpeta}/${tipo}.${extension}`
      archivos.push({ ruta, contenido, mimeType })
      return { ruta, mimeType, tamano: contenido.length }
    }

    const crearInscripcion = async (spec) => {
      const cat = categorias[spec.categoria]
      const n = numeroInscripcion++
      const creada = enNoviembre(2 + (n % 18), 9 + (n % 8))
      const enviada = masHoras(creada, 48)
      const tomada = masHoras(enviada, 24)
      const decidida = masHoras(tomada, 48)
      const { estado } = spec
      const fueEnviada = estado !== 'borrador'
      const pasoPorRevision = ['en_revision', 'aprobada', 'rechazada', 'cambios_solicitados'].includes(estado)
      const decision = ['aprobada', 'rechazada', 'cambios_solicitados', 'cancelada'].includes(estado)
      const rechazo = DEMO.RECHAZOS.find((r) => r.tipo === spec.rechazo) ?? DEMO.RECHAZOS[n % DEMO.RECHAZOS.length]

      // Equipo y responsable (que también es el DT)
      const equipoId = randomUUID()
      const adultoId = randomUUID()
      const inscripcionId = randomUUID()
      await insertar(c, 'equipos', ['id', 'edicion_id', 'categoria_id', 'nombre', 'institucion', 'ciudad', 'creado_en', 'actualizado_en'], [
        [equipoId, edicion.id, cat.id, spec.nombre, spec.institucion, spec.ciudad, creada, creada],
      ])
      const slug = spec.nombre.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase()
      await insertar(c, 'adultos', ['id', 'edicion_id', 'nombre_completo', 'email', 'telefono', 'creado_en', 'actualizado_en'], [
        [adultoId, edicion.id, spec.responsable, `responsable.${slug}@demo.local`, `99900${dos(n)}000`, creada, creada],
      ])
      await insertar(c, 'miembros_equipo', ['equipo_id', 'adulto_id', 'rol'], [
        [equipoId, adultoId, 'responsable'],
        [equipoId, adultoId, 'dt'],
      ])

      const codigo = generarCodigoAcceso()
      codigosGenerados[spec.nombre] = codigo
      await insertar(
        c,
        'inscripciones',
        ['id', 'edicion_id', 'equipo_id', 'estado', 'codigo_acceso_hash', 'acepta_reglamento_en', 'version_reglamento',
          'enviada_en', 'decidida_en', 'decidida_por_id', 'motivo_decision', 'creado_en', 'actualizado_en'],
        [[
          inscripcionId, edicion.id, equipoId, estado, hashCodigoAcceso(codigo),
          fueEnviada ? enviada : null, fueEnviada ? VERSION_REGLAMENTO : null, fueEnviada ? enviada : null,
          decision ? decidida : null, decision && estado !== 'cancelada' ? usuarios.registro.id : null, spec.motivo ?? null,
          creada, decision ? decidida : pasoPorRevision ? tomada : fueEnviada ? enviada : creada,
        ]],
      )

      // Jugadores y sus documentos
      const filasJugadores = []
      const filasDocumentos = []
      const eventos = []
      const revisado = (estadoDoc) => (estadoDoc === 'pendiente' ? [null, null] : [usuarios.registro.id, tomada])
      const sexo = cat.rama === 'femenil' ? 'M' : 'H'

      for (let i = 0; i < spec.jugadores; i++) {
        consecutivo += 1
        const jugadorId = randomUUID()
        const anio = cat.anioNacimientoDesde + (i % (cat.anioNacimientoHasta - cat.anioNacimientoDesde + 1))
        const fechaNacimiento = `${anio}-${dos(((n + i) % 12) + 1)}-${dos(((n * 5 + i * 3) % 28) + 1)}`
        const curp = curpFicticia(fechaNacimiento, consecutivo, sexo)
        const nombres = spec.nombresJugadores?.(i) ?? DEMO.NOMBRES[cat.rama][(n * 3 + i) % DEMO.NOMBRES[cat.rama].length]
        const apellidos =
          spec.apellidosJugadores ?? `${DEMO.APELLIDOS[(n + i) % 20]} ${DEMO.APELLIDOS[(n * 7 + i * 3 + 5) % 20]}`
        const tutor = `${DEMO.ADULTOS[(n + i) % DEMO.ADULTOS.length]} ${apellidos.split(' ')[0]}`
        const estados = documentosDelJugador({ docs: spec.docs, rechazo }, i, spec.jugadores)

        filasJugadores.push([
          jugadorId, equipoId, edicion.id, nombres, apellidos, fechaNacimiento, curp, tutor,
          `99901${dos(n)}${String(i).padStart(3, '0')}`, i + 1, estadoJugador(estados), creada, creada,
        ])

        const lineas = [
          `Nombre: ${nombres} ${apellidos}`,
          `Fecha de nacimiento: ${fechaNacimiento}`,
          `CURP: ${curp}`,
          `Padre, madre o tutor: ${tutor}`,
          `Equipo: ${spec.nombre} (${cat.nombre})`,
        ]
        for (const [tipo, estadoDoc] of Object.entries(estados)) {
          const archivo = archivoDocumento(`jugador-${jugadorId}`, tipo, lineas, consecutivo)
          const esRechazo = estadoDoc === 'rechazado'
          const documentoId = randomUUID()
          filasDocumentos.push([
            documentoId, edicion.id, jugadorId, null, tipo, archivo.ruta, archivo.mimeType, archivo.tamano, estadoDoc,
            esRechazo ? rechazo.motivo : null, esRechazo ? rechazo.comentario : null, ...revisado(estadoDoc),
            masHoras(creada, 2 + i),
          ])
          if (esRechazo) {
            eventos.push(['usuario', usuarios.registro.id, 'revisar_documento', 'documento', documentoId, 'pendiente', 'rechazado',
              rechazo.motivo, { inscripcionId, tipo }, masHoras(tomada, 1)])
          }
        }
      }

      // Identificación del DT: falta en los borradores parciales y en los que no tienen documentos
      if (!['ninguno', 'parcial'].includes(spec.docs) && spec.jugadores > 0) {
        const estadoDt = ['aprobado', 'mixto', 'rechazo'].includes(spec.docs) ? 'aprobado' : 'pendiente'
        const archivo = archivoDocumento(`adulto-${adultoId}`, 'identificacion_oficial', [
          `Nombre: ${spec.responsable}`,
          `Equipo: ${spec.nombre} (${cat.nombre})`,
          'Rol: responsable y director técnico',
        ])
        filasDocumentos.push([
          randomUUID(), edicion.id, null, adultoId, 'identificacion_oficial', archivo.ruta, archivo.mimeType, archivo.tamano,
          estadoDt, null, null, ...revisado(estadoDt), masHoras(creada, 1),
        ])
      }

      await insertar(
        c,
        'jugadores',
        ['id', 'equipo_id', 'edicion_id', 'nombres', 'apellidos', 'fecha_nacimiento', 'curp', 'nombre_tutor',
          'telefono_tutor', 'numero_camiseta', 'estado', 'creado_en', 'actualizado_en'],
        filasJugadores,
      )
      await insertar(
        c,
        'documentos',
        ['id', 'edicion_id', 'jugador_id', 'adulto_id', 'tipo', 'ruta_storage', 'mime_type', 'tamano_bytes', 'estado',
          'motivo_rechazo', 'comentario_rechazo', 'revisado_por_id', 'revisado_en', 'subido_en'],
        filasDocumentos,
      )

      // Pago (solo después de enviar)
      if (spec.pago && fueEnviada) {
        const cortesia = spec.pago === 'cortesia'
        await insertar(
          c,
          'pagos',
          ['inscripcion_id', 'edicion_id', 'monto_centavos', 'estado', 'pagado_en', 'motivo_cortesia', 'cortesia_por_id', 'creado_en', 'actualizado_en'],
          [[
            inscripcionId, edicion.id, cat.precioCentavos, spec.pago, spec.pago === 'pagado' ? masHoras(enviada, 1) : null,
            cortesia ? 'Beca del comité organizador' : null, cortesia ? usuarios.finanzas.id : null, enviada, masHoras(enviada, 1),
          ]],
        )
        if (spec.pago !== 'pendiente') {
          eventos.push(cortesia
            ? ['usuario', usuarios.finanzas.id, 'pagar', 'inscripcion', inscripcionId, null, 'cortesia', 'Beca del comité organizador', null, masHoras(enviada, 1)]
            : ['responsable', null, 'pagar', 'inscripcion', inscripcionId, null, 'pagado', null, null, masHoras(enviada, 1)])
        }
      }

      // Historial (bitácora de auditoría) coherente con el estado
      eventos.push(['responsable', null, 'crear_inscripcion', 'inscripcion', inscripcionId, null, 'borrador', null, null, creada])
      if (fueEnviada) {
        eventos.push(['responsable', null, 'enviar_inscripcion', 'inscripcion', inscripcionId, 'borrador', 'enviada', null, null, enviada])
      }
      if (pasoPorRevision) {
        eventos.push(['usuario', usuarios.registro.id, 'cambiar_estado', 'inscripcion', inscripcionId, 'enviada', 'en_revision', null, null, tomada])
      }
      if (decision && estado !== 'cancelada') {
        eventos.push(['usuario', usuarios.registro.id, 'cambiar_estado', 'inscripcion', inscripcionId, 'en_revision', estado, spec.motivo ?? null, null, decidida])
      }
      if (estado === 'cancelada') {
        eventos.push(['responsable', null, 'cambiar_estado', 'inscripcion', inscripcionId, 'enviada', 'cancelada', spec.motivo ?? null, null, decidida])
      }
      await insertar(
        c,
        'eventos_auditoria',
        ['edicion_id', 'actor_tipo', 'actor_usuario_id', 'accion', 'entidad', 'entidad_id', 'estado_previo', 'estado_nuevo',
          'motivo', 'metadata', 'creado_en'],
        eventos.map((e) => [edicion.id, ...e]),
      )
    }

    // Las 3 inscripciones base (una por categoría): las usan las pruebas y el guion del demo
    const base = (nombre, categoria, estado, jugadores, docs, pago) => ({
      nombre, categoria, estado, jugadores, docs, pago,
      institucion: 'Colegio Demo', ciudad: 'Mérida', responsable: `Responsable ${nombre}`,
      nombresJugadores: (i) => `Jugador ${dos(i + 1)}`, apellidosJugadores: `Demo ${nombre}`,
    })
    await crearInscripcion(base('Halcones Demo', 'SUB12V', 'aprobada', 6, 'aprobado', 'pagado'))
    await crearInscripcion(base('Tiburones Demo', 'SUB15V', 'enviada', 6, 'pendiente', 'pendiente'))
    await crearInscripcion(base('Águilas Demo', 'SUB15F', 'borrador', 3, 'ninguno', null))

    if (demo) {
      let k = 0
      for (const [categoria, equipos] of Object.entries(DEMO.EQUIPOS_DEMO)) {
        for (const equipo of equipos) {
          await crearInscripcion({
            ...equipo,
            categoria,
            institucion: DEMO.INSTITUCIONES[k % DEMO.INSTITUCIONES.length],
            ciudad: DEMO.CIUDADES[k % DEMO.CIUDADES.length],
            responsable: `${DEMO.ADULTOS[k % DEMO.ADULTOS.length]} ${DEMO.APELLIDOS[(k * 3 + 7) % DEMO.APELLIDOS.length]}`,
          })
          k += 1
        }
      }
    }

    return codigosGenerados
  })

  // Después del COMMIT: archivos nuevos al bucket y limpieza de los de la carga anterior
  await subirArchivos(archivos, log)
  for (let i = 0; i < anteriores.length; i += 100) {
    await storage.eliminar(anteriores.slice(i, i + 100)).catch((e) => log(`  Aviso: no se pudieron borrar archivos anteriores (${e.message})`))
  }

  const total = Object.keys(codigos).length
  log(`✔ Seed cargado: edición 2027, 3 categorías, 4 usuarios del panel y ${total} inscripciones (${archivos.length} documentos ficticios).`)
  log('  Usuarios: admin_tecnico@demo.local, registro@demo.local, coordinacion@demo.local, finanzas@demo.local')
  log('  Códigos de acceso de las inscripciones (solo se muestran ahora):')
  for (const [equipo, codigo] of Object.entries(codigos)) log(`    ${equipo}: ${codigo}`)
  return codigos
}

if (require.main === module) {
  sembrar({ reset: process.argv.includes('--reset'), demo: process.argv.includes('--demo') })
    .catch((error) => {
      console.error(error.message)
      process.exitCode = 1
    })
    .finally(() => db.cerrar())
}

module.exports = { sembrar, curpFicticia }
