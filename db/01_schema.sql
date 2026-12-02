-- =====================================================================
-- 01_schema.sql
-- Rediseño de la base de datos de evaluación docente.
--
-- Reglas de negocio que implementa este esquema:
--   1. Solo existen dos roles: admin (con cuenta) y alumno (anónimo, sin cuenta).
--   2. El alumno entra únicamente con la clave de su grupo mientras la
--      ventana de evaluación esté activa.
--   3. Cada entrada recibe un consecutivo: GTI171_1, GTI171_2, ...
--   4. Una sesión evalúa a TODOS los profesores del grupo en un solo envío.
--   5. Los comentarios se etiquetan como "GTI171_2: texto".
--   6. El reporte se genera por profesor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Administradores (Supabase Auth)
-- ---------------------------------------------------------------------
create table if not exists public.admin_perfil (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null,
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);

comment on table public.admin_perfil is
  'Perfil de administrador. Se enlaza 1:1 con auth.users. Solo los admins tienen cuenta.';

-- ---------------------------------------------------------------------
-- Catálogo académico
-- ---------------------------------------------------------------------
create table if not exists public.materia (
  id_materia  integer generated always as identity primary key,
  nombre      text not null unique,
  activo      boolean not null default true
);

create table if not exists public.profesor (
  id_profesor integer generated always as identity primary key,
  nombre      text not null,
  apellidos   text not null,
  activo      boolean not null default true
);

create table if not exists public.grupo (
  id_grupo     integer generated always as identity primary key,
  clave        text not null unique,
  num_alumnos  integer not null default 0 check (num_alumnos >= 0),
  activo       boolean not null default true,
  constraint grupo_clave_formato
    check (clave ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$')
);

comment on column public.grupo.num_alumnos is
  'Total esperado de alumnos. Es el denominador del indicador "X de Y". No existe lista nominal.';

create table if not exists public.imparticion (
  id_imparticion integer generated always as identity primary key,
  id_grupo       integer not null references public.grupo (id_grupo) on delete cascade,
  id_profesor    integer not null references public.profesor (id_profesor),
  id_materia     integer not null references public.materia (id_materia),
  activo         boolean not null default true,
  constraint imparticion_unica unique (id_grupo, id_profesor, id_materia)
);

comment on table public.imparticion is
  'Un profesor imparte una materia a un grupo. Cada fila es una sección evaluable.';

-- ---------------------------------------------------------------------
-- Cuestionario
-- ---------------------------------------------------------------------
create table if not exists public.cuestionario (
  id_cuestionario integer generated always as identity primary key,
  nombre          text not null,
  version         integer not null default 1 check (version >= 1),
  estado          text not null default 'borrador'
                    check (estado in ('borrador', 'activo', 'archivado')),
  creado_en       timestamptz not null default now(),
  constraint cuestionario_nombre_version unique (nombre, version)
);

create table if not exists public.pregunta (
  id_pregunta     integer generated always as identity primary key,
  id_cuestionario integer not null references public.cuestionario (id_cuestionario) on delete cascade,
  numero          smallint not null check (numero >= 1),
  texto           text not null check (length(btrim(texto)) between 1 and 500),
  constraint pregunta_unica unique (id_cuestionario, numero)
);

-- ---------------------------------------------------------------------
-- Ventana de evaluación
-- ---------------------------------------------------------------------
create table if not exists public.sesion (
  id_sesion               integer generated always as identity primary key,
  id_grupo                integer not null references public.grupo (id_grupo),
  id_cuestionario         integer not null references public.cuestionario (id_cuestionario),
  inicio                  timestamptz not null,
  fin                     timestamptz not null,
  estado                  text not null default 'programada'
                            check (estado in ('programada', 'abierta', 'cerrada')),
  contador_participantes  integer not null default 0 check (contador_participantes >= 0),
  creada_por              uuid references public.admin_perfil (id) on delete set null,
  creada_en               timestamptz not null default now(),
  abierta_por             uuid references public.admin_perfil (id) on delete set null,
  abierta_en              timestamptz,
  cerrada_por             uuid references public.admin_perfil (id) on delete set null,
  cerrada_en              timestamptz,
  constraint sesion_periodo_valido check (fin > inicio)
);

-- Solo puede haber una sesión abierta por grupo a la vez.
create unique index if not exists ux_sesion_abierta_por_grupo
  on public.sesion (id_grupo)
  where estado = 'abierta';

create index if not exists ix_sesion_grupo_inicio
  on public.sesion (id_grupo, inicio desc);

-- Bitácora de la sesión (quién la creó, abrió o cerró).
create table if not exists public.sesion_evento (
  id_evento  bigint generated always as identity primary key,
  id_sesion  integer not null references public.sesion (id_sesion) on delete cascade,
  accion     text not null check (accion in ('creada', 'abierta', 'cerrada')),
  id_admin   uuid references public.admin_perfil (id) on delete set null,
  fecha      timestamptz not null default now()
);

create index if not exists ix_sesion_evento_sesion
  on public.sesion_evento (id_sesion, fecha);

-- ---------------------------------------------------------------------
-- Participación anónima
-- ---------------------------------------------------------------------
create table if not exists public.participacion (
  id_participacion bigint generated always as identity primary key,
  id_sesion        integer not null references public.sesion (id_sesion) on delete cascade,
  numero           integer not null check (numero >= 1),
  huella           text not null check (length(huella) between 8 and 128),
  token            uuid not null default gen_random_uuid() unique,
  creada_en        timestamptz not null default now(),
  enviada_en       timestamptz,
  constraint participacion_numero_unico unique (id_sesion, numero),
  constraint participacion_huella_unica unique (id_sesion, huella)
);

comment on table public.participacion is
  'Una entrada anónima a la evaluación. numero es el consecutivo que forma GTI171_2. No guarda nombre, matrícula ni cuenta.';

comment on column public.participacion.huella is
  'Hash de un identificador aleatorio del navegador. Solo sirve para evitar envíos duplicados del mismo dispositivo.';

create index if not exists ix_participacion_sesion
  on public.participacion (id_sesion);

-- ---------------------------------------------------------------------
-- Respuestas y comentarios (por profesor)
-- ---------------------------------------------------------------------
create table if not exists public.respuesta (
  id_participacion bigint not null references public.participacion (id_participacion) on delete cascade,
  id_imparticion   integer not null references public.imparticion (id_imparticion),
  id_pregunta      integer not null references public.pregunta (id_pregunta),
  puntuacion       smallint not null check (puntuacion between 1 and 10),
  primary key (id_participacion, id_imparticion, id_pregunta)
);

create index if not exists ix_respuesta_imparticion_pregunta
  on public.respuesta (id_imparticion, id_pregunta);

create table if not exists public.comentario (
  id_comentario    bigint generated always as identity primary key,
  id_participacion bigint not null references public.participacion (id_participacion) on delete cascade,
  id_imparticion   integer not null references public.imparticion (id_imparticion),
  texto            text not null check (length(btrim(texto)) between 1 and 500),
  constraint comentario_unico_por_profesor unique (id_participacion, id_imparticion)
);

create index if not exists ix_comentario_imparticion
  on public.comentario (id_imparticion);
