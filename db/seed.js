/**
 * Datos de demostración. TODOS son ficticios: los jugadores representan menores de edad,
 * así que nunca se cargan nombres, CURP ni teléfonos reales.
 *
 *   npm run db:seed            → carga los datos si la base está vacía
 *   npm run db:seed -- --reset → vacía las tablas y vuelve a cargar
 */
const bcrypt = require('bcryptjs')
const db = require('../src/config/db')
const { generarCodigoAcceso, hashCodigoAcceso } = require('../src/utils/codigoAcceso')

const TABLAS = [
  'eventos_auditoria', 'pagos', 'documentos', 'jugadores', 'inscripciones',
  'miembros_equipo', 'adultos', 'equipos', 'usuarios', 'categorias', 'ediciones',
]

const TIPOS_JUGADOR = ['acta_nacimiento', 'curp', 'foto', 'responsiva']
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** CURP con formato válido pero inventada: siempre empieza con "DEMO". */
const curpFicticia = (fechaNacimiento, consecutivo) => {
  const [anio, mes, dia] = fechaNacimiento.split('-')
  const a = LETRAS[consecutivo % 26]
  const b = LETRAS[Math.floor(consecutivo / 26) % 26]
  return `DEMO${anio.slice(2)}${mes}${dia}HYN${a}${b}X0${consecutivo % 10}`
}

const sembrar = async ({ reset = false, silencioso = false } = {}) => {
  const log = (...m) => !silencioso && console.log(...m)
  const password = process.env.SEED_ADMIN_PASSWORD
  if (!password) throw new Error('Falta SEED_ADMIN_PASSWORD en el .env')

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
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id, anio_nacimiento_desde, precio_centavos`,
        [edicion.id, nombre, codigo, rama, desde, hasta, min, max, precio],
      )
      categorias[codigo] = fila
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

    // ---------------------------------------------------------------- Inscripciones de ejemplo
    let consecutivo = 0
    const codigosGenerados = {}

    const crearInscripcion = async ({ nombre, codigoCategoria, estado, jugadores, estadoDocs, pago }) => {
      const cat = categorias[codigoCategoria]
      const equipo = await uno(
        `INSERT INTO equipos (edicion_id, categoria_id, nombre, institucion, ciudad)
         VALUES ($1, $2, $3, 'Colegio Demo', 'Mérida') RETURNING id`,
        [edicion.id, cat.id, nombre],
      )
      const adulto = await uno(
        `INSERT INTO adultos (edicion_id, nombre_completo, email, telefono)
         VALUES ($1, $2, $3, '9990000000') RETURNING id`,
        [edicion.id, `Responsable ${nombre}`, `responsable.${nombre.toLowerCase().replace(/\W+/g, '')}@demo.local`],
      )
      await q(`INSERT INTO miembros_equipo (equipo_id, adulto_id, rol) VALUES ($1, $2, 'responsable'), ($1, $2, 'dt')`, [
        equipo.id,
        adulto.id,
      ])

      const codigo = generarCodigoAcceso()
      codigosGenerados[nombre] = codigo
      const enviada = estado !== 'borrador'
      const aprobada = estado === 'aprobada'
      const inscripcion = await uno(
        `INSERT INTO inscripciones (edicion_id, equipo_id, estado, codigo_acceso_hash, acepta_reglamento_en,
                                    version_reglamento, enviada_en, decidida_en, decidida_por_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [
          edicion.id, equipo.id, estado, hashCodigoAcceso(codigo),
          enviada ? new Date() : null, enviada ? 'reglamento-2027-v1' : null, enviada ? new Date() : null,
          aprobada ? new Date() : null, aprobada ? usuarios.registro.id : null,
        ],
      )

      for (let i = 1; i <= jugadores; i++) {
        consecutivo += 1
        const fechaNacimiento = `${cat.anioNacimientoDesde}-0${(i % 9) + 1}-1${i % 9}`
        const jugador = await uno(
          `INSERT INTO jugadores (equipo_id, edicion_id, nombres, apellidos, fecha_nacimiento, curp,
                                  nombre_tutor, telefono_tutor, numero_camiseta, estado)
           VALUES ($1, $2, $3, $4, $5, $6, $7, '9990000000', $8, $9) RETURNING id`,
          [
            equipo.id, edicion.id, `Jugador ${String(i).padStart(2, '0')}`, `Demo ${nombre}`, fechaNacimiento,
            curpFicticia(fechaNacimiento, consecutivo), `Tutor Demo ${i}`, i,
            estadoDocs === 'aprobado' ? 'aprobado' : 'pendiente',
          ],
        )
        if (estadoDocs) {
          for (const tipo of TIPOS_JUGADOR) {
            await q(
              `INSERT INTO documentos (edicion_id, jugador_id, tipo, ruta_storage, mime_type, tamano_bytes, estado,
                                       revisado_por_id, revisado_en)
               VALUES ($1, $2, $3, $4, 'application/pdf', 120000, $5, $6, $7)`,
              [
                edicion.id, jugador.id, tipo, `demo/${jugador.id}/${tipo}.pdf`, estadoDocs,
                estadoDocs === 'aprobado' ? usuarios.registro.id : null, estadoDocs === 'aprobado' ? new Date() : null,
              ],
            )
          }
        }
      }

      if (estadoDocs) {
        await q(
          `INSERT INTO documentos (edicion_id, adulto_id, tipo, ruta_storage, mime_type, tamano_bytes, estado,
                                   revisado_por_id, revisado_en)
           VALUES ($1, $2, 'identificacion_oficial', $3, 'application/pdf', 90000, $4, $5, $6)`,
          [
            edicion.id, adulto.id, `demo/${adulto.id}/identificacion_oficial.pdf`, estadoDocs,
            estadoDocs === 'aprobado' ? usuarios.registro.id : null, estadoDocs === 'aprobado' ? new Date() : null,
          ],
        )
      }

      if (pago) {
        await q(
          `INSERT INTO pagos (inscripcion_id, edicion_id, monto_centavos, estado, pagado_en)
           VALUES ($1, $2, $3, $4, $5)`,
          [inscripcion.id, edicion.id, cat.precioCentavos, pago, pago === 'pagado' ? new Date() : null],
        )
      }

      await q(
        `INSERT INTO eventos_auditoria (edicion_id, actor_tipo, accion, entidad, entidad_id, estado_nuevo, metadata)
         VALUES ($1, 'sistema', 'seed', 'inscripcion', $2, $3, '{"origen":"seed"}')`,
        [edicion.id, inscripcion.id, estado],
      )
    }

    await crearInscripcion({ nombre: 'Halcones Demo', codigoCategoria: 'SUB12V', estado: 'aprobada', jugadores: 6, estadoDocs: 'aprobado', pago: 'pagado' })
    await crearInscripcion({ nombre: 'Tiburones Demo', codigoCategoria: 'SUB15V', estado: 'enviada', jugadores: 6, estadoDocs: 'pendiente', pago: 'pendiente' })
    await crearInscripcion({ nombre: 'Águilas Demo', codigoCategoria: 'SUB15F', estado: 'borrador', jugadores: 3 })

    return codigosGenerados
  })

  log('✔ Seed cargado: edición 2027, 3 categorías, 4 usuarios del panel y 3 inscripciones de ejemplo.')
  log('  Usuarios: admin_tecnico@demo.local, registro@demo.local, coordinacion@demo.local, finanzas@demo.local')
  log('  Códigos de acceso de las inscripciones de ejemplo (solo se muestran ahora):')
  for (const [equipo, codigo] of Object.entries(codigos)) log(`    ${equipo}: ${codigo}`)
  return codigos
}

if (require.main === module) {
  sembrar({ reset: process.argv.includes('--reset') })
    .catch((error) => {
      console.error(error.message)
      process.exitCode = 1
    })
    .finally(() => db.cerrar())
}

module.exports = { sembrar, curpFicticia }
