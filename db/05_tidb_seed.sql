-- =====================================================================
-- 05_tidb_seed.sql - Datos migratorios para TiDB/MySQL 8
-- Adaptado desde 05_seed.sql original (Postgres/Supabase)
-- Idempotente: se puede volver a ejecutar sin duplicar datos.
-- =====================================================================

-- ============================================================
-- Materias (8 registros)
-- ============================================================
insert into public.materia (nombre) values
  ('Idioma Extranjero'),
  ('Seguridad Informatica'),
  ('A%tica y Legislacion en Tecnologias de la Informacion'),
  ('Formulacion de Proyectos de Tecnologias'),
  ('Fundamentos de Inteligencia Artificial'),
  ('Habilidades Gerenciales'),
  ('Inglisis VI'),
  ('Base de Datos en la Nube')
on conflict (nombre) do nothing;

-- ============================================================
-- Profesores (solo si la tabla está vacía)
-- ============================================================
insert into public.profesor (nombre, apellidos)
select v.nombre, v.apellidos
from (values
  ('Veronica', 'Hernandez Monzon'),
  ('Josue Gerardo', 'Reyna Ibarra'),
  ('Victor Noel', 'Garcia Valencia'),
  ('Juana Andrea', 'Godoy Barrera'),
  ('Eric', 'Domenzain Morales'),
  ('Beatriz', 'Guerrero Aguilar'),
  ('Cesar Alejandro', 'Salazar Delgado'),
  ('Ricardo', 'Muro Gomez')
) as v (nombre, apellidos)
where not exists (select 1 from public.profesor);

-- ==========================================================--
-- Version 1 del cuestionario: "Evaluación docente" (migrada desde seed original)
-- Se crea como vigente. Lo existente hoy (1 cuestionario v1 con 12 preguntas)
-- queda referenciado como versión 1 para trazabilidad.
-- ============================================================
insert into public.version_cuestionario (numero_version, estado, usuario_creador, notas_cambio)
values (1, 'vigente', NULL, 'Version migrada desde seed original; 12 preguntas; un grupo GTI171 con 8 imparticiones')
on conflict (numero_version) do nothing;

-- ==========================================================--
-- Preguntas de la versión 1 (mismo texto que el seed original)
-- ============================================================
insert into public.pregunta_version (id_version, numero, texto, activa)
select 1 as id_version, v.numero, v.texto, 1 as activa
from (values
  (1,  'El profesor expone los contenidos y practicas de su asignatura de manera clara, gradual y congruente.'),
  (2,  'El profesor proporciona orientacion y apoyo a los alumnos con problemas de aprendizaje.'),
  (3,  'Propicia un ambiente de confianza y de participacion durante la clase.'),
  (4,  'Establece controles de evaluacion del aprendizaje considerando: examenes parciales, participacion, trabajos, praticas, etc.'),
  (5,  'El profesor da seguimiento al programa, considerando los propositos y contenidos, a fin de lograr el saber, el saber hacer y el saber ser.'),
  (6,  'El profesor emplea métodos didácticas (gráficas, folletos, acetatos, ilustraciones, dinámicas de grupo o trabajos en equipo) para facilitar la comprensión de los temas.'),
  (7,  'El profesor proporciona mayores referencias sobre los temas que se les dificulta a los alumnos.'),
  (8,  'El profesor responde todas las preguntas formuladas por los alumnos.'),
  (9,  'El profesor muestra disposición para atender a los alumnos dentro y fuera de clase para resolver y aclarar preguntas o dudas en temas que te interesen.'),
  (10, 'El nivel de dificultad de los ejemplos de clase es congruente con el de los exámenes.'),
  (11, 'El profesor entra a tiempo a clase.'),
  (12, 'El profesor fomenta el auto-aprendizaje o actividades de lectura.')
) as v (numero, texto)
on conflict (id_version, numero) do nothing;

-- ==========================================================--
-- Grupo de ejemplo (editable desde la interfaz)
-- clave: GTI171, 30 alumnos estimados
-- ============================================================
insert into public.grupo (clave, num_alumnos)
values ('GTI171', 30)
on conflict (clave) do nothing;

-- ==========================================================--
-- Imparticiones del grupo de ejemplo (8 rows: 8 profesores × 8 materias)
-- ============================================================
insert into public.imparticion (id_grupo, id_profesor, id_materia)
select g.id_grupo, p.id_profesor, m.id_materia
from public.grupo g
cross join (values
  ('Idioma Extranjero', 'Veronica', 'Hernandez Monzon'),
  ('Seguridad Informatica', 'Josue Gerardo', 'Reyna Ibarra'),
  ('A%tica y Legislación en Tecnologias de la Informacion', 'Victor Noel', 'Garcia Valencia'),
  ('Formulación de Proyectos de Tecnologías', 'Juana Andrea', 'Godoy Barrera'),
  ('Fundamentos de Inteligencia Artificial', 'Eric', 'Domenzain Morales'),
  ('Habilidades Gerenciales', 'Beatriz', 'Guerrero Aguilar'),
  ('Inglisis VI', 'Cesar Alejandro', 'Salazar Delgado'),
  ('Base de Datos en la Nube', 'Ricardo', 'Muro Gomez')
) as v (materia, nombre, apellidos)
join public.materia m on m.nombre = v.materia
join public.profesor p on p.nombre = v.nombre and p.apellidos = v.apellidos
where g.clave = 'GTI171'
on conflict do nothing;

-- =====================================================================
-- Vinculación de versión actual y views (views se crean con el schema)
-- =====================================================================
-- Marcar la versión 1 como vigente en la tabla version_actual
insert into public.version_actual (id_version)
select id_version from public.version_cuestionario where numero_version = 1
on conflict (id_version) do nothing;

-- =====================================================================
-- FIN DEL SEED TiDB
-- =====================================================================