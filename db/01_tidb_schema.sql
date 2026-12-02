-- =====================================================================
-- 01_tidb_schema.sql - Esquema migratorio a TiDB/MySQL 8
-- Adaptado desde el esquema Postgres/Supabase original
-- =====================================================================
-- NOTAS DE MIGRACIÃ“N Postgres -> TiDB/MySQL 8:
-- 1. uuid -> CHAR(36) con formato 'xxxx-xxxx-xxxx-xxxx-xxxx'
-- 2. generated always as identity -> AUTO_INCREMENT
-- 3. timestamptz -> DATETIME(6) (hora UTC, conversiÃ³n en la app)
-- 4. boolean -> TINYINT(1) (1=True, 0=False)
-- 5. jsonb -> JSON
-- 6. ILIKE -> LIKE con collation utf8mb4_0900_ai_ci o se usa LOWER()
-- 7. RETURNING -> no disponible en MySQL 8; usar LAST_INSERT_ID()
-- 8. Triggers PL/pgSQL -> migrate a validaciones en backend (Node/Go)
-- 9. RLS (Row Level Security) -> migrate a lÃ³gica de backend
-- 10. views con security_invoker -> quitar; MySQL siempre usa privilegios del usuario
-- 11. Versionado de cuestionarios: nuevas tablas y vistas incluidas abajo
-- =====================================================================

-- -----------------------------------------------------------------
-- 1. Administradores (supabase auth -> perfil local)
-- -----------------------------------------------------------------
create table if not exists public.admin_perfil (
  id char(36) primary key,
  nombre text not null,
  activo tinyint(1) not null default 1,
  creado_en datetime(6) not null default now()
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------
-- 2. CatÃ¡logo acadÃ©mico
-- -----------------------------------------------------------------
-- Materias
create table if not exists public.materia (
  id_materia int not null auto_increment primary key,
  nombre text not null unique,
  activo tinyint(1) not null default 1
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Profesores
create table if not exists public.profesor (
  id_profesor int not null auto_increment primary key,
  nombre text not null,
  apellidos text not null,
  activo tinyint(1) not null default 1
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Grupos
create table if not exists public.grupo (
  id_grupo int not null auto_increment primary key,
  clave text not null unique,
  num_alumnos int not null default 0 check (num_alumnos >= 0),
  activo tinyint(1) not null default 1,
  constraint grupo_clave_formato check (clave regexp '^[A-Z0-9][A-Z0-9_-]{1,19}$')
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Imparticiones (profesor -> grupo -> materia)
create table if not exists public.imparticion (
  id_imparticion int not null auto_increment primary key,
  id_grupo int not null,
  id_profesor int not null,
  id_materia int not null,
  activo tinyint(1) not null default 1,
  constraint imparticion_unica unique (id_grupo, id_profesor, id_materia),
  constraint fk_imparticion_grupo foreign key (id_grupo) references public.grupo (id_grupo) on delete cascade,
  constraint fk_imparticion_profesor foreign key (id_profesor) references public.profesor (id_profesor),
  constraint fk_imparticion_materia foreign key (id_materia) references public.materia (id_materia)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------
-- 3. Cuestionario y Preguntas
-- -----------------------------------------------------------------
-- Cuestionarios
create table if not exists public.cuestionario (
  id_cuestionario int not null auto_increment primary key,
  nombre text not null,
  version int not null default 1 check (version >= 1),
  estado text not null default 'borrador' check (estado in ('borrador', 'activo', 'archivado')),
  creado_en datetime(6) not null default now(),
  constraint cuestionario_nombre_version unique (nombre, version)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Preguntas
create table if not exists public.pregunta (
  id_pregunta int not null auto_increment primary key,
  id_cuestionario int not null,
  numero smallint not null check (numero >= 1),
  texto text not null check (length(trim(texto)) between 1 and 500),
  constraint pregunta_unica unique (id_cuestionario, numero),
  constraint fk_pregunta_cuestionario foreign key (id_cuestionario) references public.cuestionario (id_cuestionario) on delete cascade
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------
-- 4. Ventana de evaluaciÃ³n
-- -----------------------------------------------------------------
-- Sesiones
create table if not exists public.sesion (
  id_sesion int not null auto_increment primary key,
  id_grupo int not null,
  id_cuestionario int not null,
  inicio datetime(6) not null,
  fin datetime(6) not null,
  estado text not null default 'programada' check (estado in ('programada', 'abierta', 'cerrada')),
  contador_participantes int not null default 0 check (contador_participantes >= 0),
  creada_por char(36) references public.admin_perfil (id) on delete set null,
  abierta_por char(36) references public.admin_perfil (id) on delete set null,
  abierta_en datetime(6),
  cerrada_por char(36) references public.admin_perfil (id) on delete set null,
  cerrada_en datetime(6),
  constraint fk_sesion_grupo foreign key (id_grupo) references public.grupo (id_grupo) on delete cascade,
  constraint fk_sesion_cuestionario foreign key (id_cuestionario) references public.cuestionario (id_cuestionario),
  constraint sesion_periodo_valido check (fin > inicio)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Ãndice: sesiÃ³n abierta por grupo (Ãºtil para la regla "una sola sesiÃ³n abierta por grupo")
create unique index if not exists ux_sesion_abierta_por_grupo
  on public.sesion (id_grupo)
  where estado = 'abierta';

create index if not exists ix_sesion_grupo_inicio
  on public.sesion (id_grupo, inicio desc);

-- -----------------------------------------------------------------
-- 5. ParticipaciÃ³n anÃ³nima
-- -----------------------------------------------------------------
create table if not exists public.participacion (
  id_participacion bigint not null auto_increment primary key,
  id_sesion int not null,
  numero int not null check (numero >= 1),
  huella char(32) not null check (length(huella) between 8 and 128),
  token char(36) not null unique,
  creada_en datetime(6) not null default now(),
  enviada_en datetime(6),
  constraint participacion_numero_unico unique (id_sesion, numero),
  constraint participacion_huella_unica unique (id_sesion, huella),
  constraint fk_participacion_sesion foreign key (id_sesion) references public.sesion (id_sesion) on delete cascade
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

create index if not exists ix_participacion_sesion
  on public.participacion (id_sesion);

-- -----------------------------------------------------------------
-- 6. Respuestas y Comentarios (por profesor)
-- -----------------------------------------------------------------
-- Respuestas (calificaciones 1-10 por participacion+imparticion+pregunta)
create table if not exists public.respuesta (
  id_participacion bigint not null,
  id_imparticion int not null,
  id_pregunta int not null,
  puntuacion smallint not null check (puntuacion between 0 and 10),
  primary key (id_participacion, id_imparticion, id_pregunta),
  constraint fk_respuesta_participacion foreign key (id_participacion) references public.participacion (id_participacion) on delete cascade,
  constraint fk_respuesta_imparticion foreign key (id_imparticion) references public.imparticion (id_imparticion),
  constraint fk_respuesta_pregunta foreign key (id_pregunta) references public.pregunta (id_pregunta)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

create index if not exists ix_respuesta_imparticion_pregunta
  on public.respuesta (id_imparticion, id_pregunta);

-- Comentarios (etiquetados "GTI171_2: texto")
create table if not exists public.comentario (
  id_comentario bigint not null auto_increment primary key,
  id_participacion bigint not null,
  id_imparticion int not null,
  texto text not null check (length(trim(texto)) between 1 and 500),
  constraint comentario_unico_por_profesor unique (id_participacion, id_imparticion),
  constraint fk_comentario_participacion foreign key (id_participacion) references public.participacion (id_participacion) on delete cascade,
  constraint fk_comentario_imparticion foreign key (id_imparticion) references public.imparticion (id_imparticion)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

create index if not exists ix_comentario_imparticion
  on public.comentario (id_imparticion);

-- -----------------------------------------------------------------
-- 7. Eventos de sesiÃ³n (bitÃ¡cora)
-- -----------------------------------------------------------------
create table if not exists public.sesion_evento (
  id_evento bigint not null auto_increment primary key,
  id_sesion int not null,
  accion text not null check (accion in ('creada', 'abierta', 'cerrada')),
  id_admin char(36) references public.admin_perfil (id) on delete set null,
  fecha datetime(6) not null default now(),
  constraint fk_sesion_evento_sesion foreign key (id_sesion) references public.sesion (id_sesion) on delete cascade
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

create index if not exists ix_sesion_evento_sesion
  on public.sesion_evento (id_sesion, fecha);

-- =====================================================================
-- Versionado de cuestionarios
-- =====================================================================

-- Estados: borrador, vigente, histÃ³rica
create table if not exists public.version_cuestionario (
  id_version bigint not null auto_increment primary key,
  numero_version int not null,
  fecha_creacion datetime(6) not null default now(),
  usuario_creador char(36) references public.admin_perfil (id) on delete set null,
  estado text not null default 'borrador' check (estado in ('borrador', 'vigente', 'historica')),
  notas_cambio text,
  constraint version_cuestionario_numero_uniq unique (numero_version)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- Preguntas ligadas a una versiÃ³n especÃ­fica (una pregunta puede existir en varias versiones con distinto texto/orden)
create table if not exists public.pregunta_version (
  id_pregunta_version bigint not null auto_increment primary key,
  id_version bigint not null references public.version_cuestionario (id_version) on delete cascade,
  numero smallint not null,
  texto text not null check (length(trim(texto)) between 1 and 500),
  activa tinyint(1) not null default 1,
  constraint pregunta_version_uniq unique (id_version, numero)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- MigraciÃ³n: versiÃ³n 1 (la que existe hoy) se crea automÃ¡ticamente al aplicar el schema
-- y se marca como vigente. Los datos seed insertan aquÃ­ tambiÃ©n.

-- VersiÃ³n actual vigente (solo una fila debe tener estado='vigente')
create table if not exists public.version_actual (
  id_version bigint not null references public.version_cuestionario (id_version) on delete cascade
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------
-- Versiones histÃ³ricas (lectura only)
-- -----------------------------------------------------------------
create or replace view public.v_historial_versiones
with (security_invoker = true) as
select
  v.numero_version,
  v.fecha_creacion,
  u.nombre as autor,
  v.estado,
  v.notas_cambio
from public.version_cuestionario v
left join public.admin_perfil u on u.id = v.usuario_creador
where v.estado in ('historica', 'vigente')
order by v.numero_version desc;

-- -----------------------------------------------------------------
-- Preguntas de la versiÃ³n vigente (cargadas en /evaluacion)
-- -----------------------------------------------------------------
create or replace view public.v_preguntas_versiÃ³n_vigente
with (security_invoker = true) as
select
  pv.id_pregunta_version,
  pv.numero,
  pv.texto,
  pv.activa
from public.pregunta_version pv
join public.version_cuestionario v on v.id_version = pv.id_version
where v.estado = 'vigente'
order by pv.numero;

-- -----------------------------------------------------------------
-- Respuestas ligadas a una versiÃ³n (para reporte histÃ³rico)
-- -----------------------------------------------------------------
create or replace view public.v_respuestas_por_version
with (security_invoker = true) as
select
  v.numero_version,
  r.id_imparticion,
  r.id_participacion,
  group_concat(distinct q.numero order by q.numero) as numeros_preguntas,
  count(r.id_pregunta) as total_respuestas,
  round(avg(r.puntuacion), 2) as promedio_general
from public.respuesta r
join public.participacion p on p.id_participacion = r.id_participacion
join public.sesion s on s.id_sesion = p.id_sesion
join public.version_cuestionario v on v.id_cuestionario = s.id_cuestionario
join public.pregunta_version pv on pv.id_version = v.id_version and pv.numero = r.id_pregunta
group by v.numero_version, r.id_imparticion, r.id_participacion;

-- =====================================================================
-- FIN DEL ESQUEMA TiDB
-- =====================================================================
