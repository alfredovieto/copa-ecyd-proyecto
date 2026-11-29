-- =============================================================================
-- 001 · Esquema inicial — Copa ECYD, plataforma de inscripciones
-- Modelo de PROYECTO.md §6. Las reglas de integridad viven aquí, no solo en la API:
-- llaves foráneas, unicidades, CHECKs, columnas generadas y auditoría de solo inserción.
-- =============================================================================

-- ----------------------------------------------------------------------------
-- Tipos enumerados
-- ----------------------------------------------------------------------------
CREATE TYPE estado_edicion     AS ENUM ('borrador', 'abierta', 'cerrada', 'archivada');
CREATE TYPE rama               AS ENUM ('varonil', 'femenil', 'mixta');
CREATE TYPE estado_inscripcion AS ENUM ('borrador', 'enviada', 'en_revision', 'cambios_solicitados',
                                        'aprobada', 'rechazada', 'cancelada');
CREATE TYPE estado_jugador     AS ENUM ('pendiente', 'aprobado', 'rechazado', 'cambios_solicitados');
CREATE TYPE estado_documento   AS ENUM ('pendiente', 'aprobado', 'rechazado');
CREATE TYPE tipo_documento     AS ENUM ('acta_nacimiento', 'curp', 'foto', 'responsiva', 'identificacion_oficial');
CREATE TYPE motivo_rechazo     AS ENUM ('ilegible', 'no_corresponde', 'incompleto', 'sin_firma',
                                        'foto_no_valida', 'otro');
CREATE TYPE rol_equipo         AS ENUM ('responsable', 'dt');
CREATE TYPE estado_pago        AS ENUM ('pendiente', 'pagado', 'cortesia');
CREATE TYPE rol_usuario        AS ENUM ('admin_tecnico', 'registro', 'coordinacion', 'finanzas');
CREATE TYPE tipo_actor         AS ENUM ('usuario', 'responsable', 'sistema');

-- ----------------------------------------------------------------------------
-- Función común: mantener actualizado_en
-- ----------------------------------------------------------------------------
CREATE FUNCTION marcar_actualizado_en() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- Ediciones y categorías (configuración de cada Copa)
-- ----------------------------------------------------------------------------
CREATE TABLE ediciones (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre                 text NOT NULL,
  anio                   integer NOT NULL UNIQUE,
  estado                 estado_edicion NOT NULL DEFAULT 'borrador',
  inscripciones_abren    timestamptz NOT NULL,
  inscripciones_cierran  timestamptz NOT NULL,
  fecha_referencia_edad  date NOT NULL,
  creado_en              timestamptz NOT NULL DEFAULT now(),
  actualizado_en         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ediciones_fechas_ck CHECK (inscripciones_abren < inscripciones_cierran)
);

CREATE TABLE categorias (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id             uuid NOT NULL REFERENCES ediciones (id),
  nombre                 text NOT NULL,
  codigo                 text NOT NULL,
  rama                   rama NOT NULL,
  anio_nacimiento_desde  integer NOT NULL,
  anio_nacimiento_hasta  integer NOT NULL,
  min_jugadores          integer NOT NULL,
  max_jugadores          integer NOT NULL,
  precio_centavos        integer NOT NULL,
  moneda                 char(3) NOT NULL DEFAULT 'MXN',
  activa                 boolean NOT NULL DEFAULT true,
  creado_en              timestamptz NOT NULL DEFAULT now(),
  actualizado_en         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categorias_codigo_uq UNIQUE (edicion_id, codigo),
  CONSTRAINT categorias_anios_ck CHECK (anio_nacimiento_desde <= anio_nacimiento_hasta),
  CONSTRAINT categorias_jugadores_ck CHECK (min_jugadores > 0 AND min_jugadores <= max_jugadores),
  CONSTRAINT categorias_precio_ck CHECK (precio_centavos >= 0)
);

-- ----------------------------------------------------------------------------
-- Usuarios del panel administrativo
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre          text NOT NULL,
  email           text NOT NULL UNIQUE,
  password_hash   text NOT NULL,
  rol             rol_usuario NOT NULL,
  activo          boolean NOT NULL DEFAULT true,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT usuarios_email_minusculas_ck CHECK (email = lower(btrim(email)))
);

-- ----------------------------------------------------------------------------
-- Equipos, adultos (responsable / DT) y su papel en el equipo
-- ----------------------------------------------------------------------------
CREATE TABLE equipos (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id          uuid NOT NULL REFERENCES ediciones (id),
  categoria_id        uuid NOT NULL REFERENCES categorias (id),
  nombre              text NOT NULL,
  -- BR-TEAM-03: sin acentos, minúsculas y espacios simples. La calcula la base.
  nombre_normalizado  text GENERATED ALWAYS AS (
    lower(regexp_replace(btrim(translate(nombre, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '\s+', ' ', 'g'))
  ) STORED,
  institucion         text NOT NULL,
  ciudad              text NOT NULL,
  creado_en           timestamptz NOT NULL DEFAULT now(),
  actualizado_en      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT equipos_nombre_uq UNIQUE (edicion_id, categoria_id, nombre_normalizado),
  CONSTRAINT equipos_campos_ck CHECK (btrim(nombre) <> '' AND btrim(institucion) <> '' AND btrim(ciudad) <> '')
);

CREATE TABLE adultos (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id        uuid NOT NULL REFERENCES ediciones (id),
  nombre_completo   text NOT NULL,
  email             text NOT NULL,
  email_normalizado text GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  telefono          text NOT NULL,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  actualizado_en    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT adultos_email_uq UNIQUE (edicion_id, email_normalizado)
);

CREATE TABLE miembros_equipo (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipo_id  uuid NOT NULL REFERENCES equipos (id) ON DELETE CASCADE,
  adulto_id  uuid NOT NULL REFERENCES adultos (id),
  rol        rol_equipo NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  -- BR-TEAM-02: exactamente un responsable y un DT por equipo (pueden ser el mismo adulto)
  CONSTRAINT miembros_equipo_rol_uq UNIQUE (equipo_id, rol)
);

-- ----------------------------------------------------------------------------
-- Inscripción (el trámite del equipo)
-- ----------------------------------------------------------------------------
CREATE TABLE inscripciones (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id            uuid NOT NULL REFERENCES ediciones (id),
  equipo_id             uuid NOT NULL UNIQUE REFERENCES equipos (id) ON DELETE CASCADE,
  estado                estado_inscripcion NOT NULL DEFAULT 'borrador',
  -- BR-ACC-02: solo se guarda el hash SHA-256 del código de acceso
  codigo_acceso_hash    text NOT NULL UNIQUE,
  acepta_reglamento_en  timestamptz,
  version_reglamento    text,
  enviada_en            timestamptz,
  decidida_en           timestamptz,
  decidida_por_id       uuid REFERENCES usuarios (id),
  motivo_decision       text,
  creado_en             timestamptz NOT NULL DEFAULT now(),
  actualizado_en        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inscripciones_reglamento_ck
    CHECK ((acepta_reglamento_en IS NULL) = (version_reglamento IS NULL))
);

-- ----------------------------------------------------------------------------
-- Jugadores
-- ----------------------------------------------------------------------------
CREATE TABLE jugadores (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipo_id        uuid NOT NULL REFERENCES equipos (id) ON DELETE CASCADE,
  edicion_id       uuid NOT NULL REFERENCES ediciones (id),
  nombres          text NOT NULL,
  apellidos        text NOT NULL,
  fecha_nacimiento date NOT NULL,
  curp             text NOT NULL,
  nombre_tutor     text NOT NULL,
  telefono_tutor   text NOT NULL,
  numero_camiseta  smallint,
  estado           estado_jugador NOT NULL DEFAULT 'pendiente',
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  -- BR-PLAYER-03: un jugador no puede estar en dos equipos de la misma edición
  CONSTRAINT jugadores_curp_uq UNIQUE (edicion_id, curp),
  CONSTRAINT jugadores_curp_formato_ck CHECK (curp ~ '^[A-Z]{4}[0-9]{6}[HMX][A-Z]{5}[A-Z0-9][0-9]$'),
  CONSTRAINT jugadores_camiseta_ck CHECK (numero_camiseta IS NULL OR numero_camiseta BETWEEN 0 AND 99)
);

-- ----------------------------------------------------------------------------
-- Documentos (de jugador o del DT). El archivo vive en Storage privado.
-- ----------------------------------------------------------------------------
CREATE TABLE documentos (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id          uuid NOT NULL REFERENCES ediciones (id),
  jugador_id          uuid REFERENCES jugadores (id) ON DELETE CASCADE,
  adulto_id           uuid REFERENCES adultos (id),
  tipo                tipo_documento NOT NULL,
  ruta_storage        text NOT NULL,
  mime_type           text NOT NULL,
  tamano_bytes        integer NOT NULL,
  estado              estado_documento NOT NULL DEFAULT 'pendiente',
  motivo_rechazo      motivo_rechazo,
  comentario_rechazo  text,
  revisado_por_id     uuid REFERENCES usuarios (id),
  revisado_en         timestamptz,
  subido_en           timestamptz NOT NULL DEFAULT now(),
  sustituido_en       timestamptz,
  -- Pertenece a un jugador o a un adulto, nunca a ambos
  CONSTRAINT documentos_duenio_ck CHECK ((jugador_id IS NULL) <> (adulto_id IS NULL)),
  -- BR-DOC-07: el adulto (DT) solo sube identificación oficial; el jugador, los otros 4
  CONSTRAINT documentos_tipo_duenio_ck CHECK (
    (adulto_id IS NULL OR tipo = 'identificacion_oficial') AND
    (jugador_id IS NULL OR tipo <> 'identificacion_oficial')
  ),
  -- BR-DOC-02: PDF/JPG/PNG de hasta 10 MB
  CONSTRAINT documentos_mime_ck CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  CONSTRAINT documentos_tamano_ck CHECK (tamano_bytes > 0 AND tamano_bytes <= 10485760),
  -- BR-DOC-04: rechazo con motivo; "otro" exige comentario
  CONSTRAINT documentos_rechazo_ck CHECK (estado <> 'rechazado' OR motivo_rechazo IS NOT NULL),
  CONSTRAINT documentos_otro_ck CHECK (motivo_rechazo IS DISTINCT FROM 'otro' OR comentario_rechazo IS NOT NULL)
);

-- Un solo documento vigente por dueño y tipo (BR-DOC-03: los sustituidos se conservan)
CREATE UNIQUE INDEX documentos_vigente_jugador_uq ON documentos (jugador_id, tipo)
  WHERE sustituido_en IS NULL AND jugador_id IS NOT NULL;
CREATE UNIQUE INDEX documentos_vigente_adulto_uq ON documentos (adulto_id, tipo)
  WHERE sustituido_en IS NULL AND adulto_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Pago (uno por inscripción; simulado en esta versión)
-- ----------------------------------------------------------------------------
CREATE TABLE pagos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inscripcion_id   uuid NOT NULL UNIQUE REFERENCES inscripciones (id) ON DELETE CASCADE,
  edicion_id       uuid NOT NULL REFERENCES ediciones (id),
  monto_centavos   integer NOT NULL,
  moneda           char(3) NOT NULL DEFAULT 'MXN',
  estado           estado_pago NOT NULL DEFAULT 'pendiente',
  pagado_en        timestamptz,
  motivo_cortesia  text,
  cortesia_por_id  uuid REFERENCES usuarios (id),
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pagos_monto_ck CHECK (monto_centavos >= 0),
  CONSTRAINT pagos_pagado_ck CHECK (estado <> 'pagado' OR pagado_en IS NOT NULL),
  -- BR-PAY-07: una cortesía exige motivo y quién la autorizó
  CONSTRAINT pagos_cortesia_ck CHECK (estado <> 'cortesia' OR (motivo_cortesia IS NOT NULL AND cortesia_por_id IS NOT NULL))
);

-- ----------------------------------------------------------------------------
-- Auditoría (solo inserción)
-- ----------------------------------------------------------------------------
CREATE TABLE eventos_auditoria (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edicion_id        uuid REFERENCES ediciones (id),
  actor_tipo        tipo_actor NOT NULL,
  actor_usuario_id  uuid REFERENCES usuarios (id),
  accion            text NOT NULL,
  entidad           text NOT NULL,
  entidad_id        uuid NOT NULL,
  estado_previo     text,
  estado_nuevo      text,
  motivo            text,
  metadata          jsonb,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT eventos_actor_ck CHECK (actor_tipo <> 'usuario' OR actor_usuario_id IS NOT NULL)
);

CREATE FUNCTION impedir_modificar_auditoria() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'eventos_auditoria es de solo inserción';
END;
$$;

CREATE TRIGGER eventos_auditoria_solo_insercion
  BEFORE UPDATE OR DELETE ON eventos_auditoria
  FOR EACH ROW EXECUTE FUNCTION impedir_modificar_auditoria();

-- ----------------------------------------------------------------------------
-- Triggers de actualizado_en
-- ----------------------------------------------------------------------------
CREATE TRIGGER ediciones_actualizado_en     BEFORE UPDATE ON ediciones     FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER categorias_actualizado_en    BEFORE UPDATE ON categorias    FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER usuarios_actualizado_en      BEFORE UPDATE ON usuarios      FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER equipos_actualizado_en       BEFORE UPDATE ON equipos       FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER adultos_actualizado_en       BEFORE UPDATE ON adultos       FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER inscripciones_actualizado_en BEFORE UPDATE ON inscripciones FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER jugadores_actualizado_en     BEFORE UPDATE ON jugadores     FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();
CREATE TRIGGER pagos_actualizado_en         BEFORE UPDATE ON pagos         FOR EACH ROW EXECUTE FUNCTION marcar_actualizado_en();

-- ----------------------------------------------------------------------------
-- Índices de consulta
-- ----------------------------------------------------------------------------
CREATE INDEX categorias_edicion_idx      ON categorias (edicion_id);
CREATE INDEX equipos_categoria_idx       ON equipos (categoria_id);
CREATE INDEX miembros_equipo_adulto_idx  ON miembros_equipo (adulto_id);
CREATE INDEX inscripciones_estado_idx    ON inscripciones (edicion_id, estado);
CREATE INDEX jugadores_equipo_idx        ON jugadores (equipo_id);
CREATE INDEX documentos_jugador_idx      ON documentos (jugador_id);
CREATE INDEX documentos_adulto_idx       ON documentos (adulto_id);
CREATE INDEX eventos_entidad_idx         ON eventos_auditoria (entidad, entidad_id);

-- ----------------------------------------------------------------------------
-- Row Level Security: la API se conecta como dueña de las tablas (no le aplica).
-- Activarla sin políticas bloquea el acceso directo por la Data API de Supabase
-- (llaves anon/authenticated), que esta plataforma no usa.
-- ----------------------------------------------------------------------------
ALTER TABLE ediciones         ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias        ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios          ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipos           ENABLE ROW LEVEL SECURITY;
ALTER TABLE adultos           ENABLE ROW LEVEL SECURITY;
ALTER TABLE miembros_equipo   ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscripciones     ENABLE ROW LEVEL SECURITY;
ALTER TABLE jugadores         ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos_auditoria ENABLE ROW LEVEL SECURITY;
