-- =====================================================================
-- 05_seed.sql
-- Catálogo real de la Universidad del Norte de Guanajuato y el
-- cuestionario oficial de 12 preguntas.
-- Es idempotente: se puede volver a ejecutar sin duplicar.
-- =====================================================================

-- Materias
insert into public.materia (nombre) values
  ('Idioma Extranjero'),
  ('Seguridad Informática'),
  ('Ética y Legislación en Tecnologías de la Información'),
  ('Formulación de Proyectos de Tecnologías'),
  ('Fundamentos de Inteligencia Artificial'),
  ('Habilidades Gerenciales'),
  ('Inglés VI'),
  ('Base de Datos en la Nube')
on conflict (nombre) do nothing;

-- Profesores (solo si la tabla está vacía)
insert into public.profesor (nombre, apellidos)
select v.nombre, v.apellidos
from (values
  ('Verónica',        'Hernández Monzón'),
  ('José Gerardo',    'Reyna Ibarra'),
  ('Víctor Noel',     'García Valencia'),
  ('Juana Andrea',    'Godoy Barrera'),
  ('Eric',            'Domenzain Morales'),
  ('Beatriz',         'Guerrero Aguilar'),
  ('César Alejandro', 'Salazar Delgado'),
  ('Ricardo',         'Muro Gómez')
) as v (nombre, apellidos)
where not exists (select 1 from public.profesor);

-- Cuestionario oficial
insert into public.cuestionario (nombre, version, estado)
values ('Evaluación docente', 1, 'activo')
on conflict (nombre, version) do nothing;

-- 12 preguntas
insert into public.pregunta (id_cuestionario, numero, texto)
select c.id_cuestionario, v.numero, v.texto
from public.cuestionario c
cross join (values
  (1,  'El profesor expone los contenidos y prácticas de su asignatura de manera clara, gradual y congruente.'),
  (2,  'El profesor proporciona orientación y apoyo a los alumnos con problemas de aprendizaje.'),
  (3,  'Propicia un ambiente de confianza y de participación durante la clase.'),
  (4,  'Establece controles de evaluación del aprendizaje considerando: exámenes parciales, participación, trabajos, prácticas, etc.'),
  (5,  'El profesor da seguimiento al programa, considerando los propósitos y contenidos, a fin de lograr el saber, el saber hacer y el saber ser.'),
  (6,  'El profesor emplea métodos didácticos (gráficas, folletos, acetatos, ilustraciones, dinámicas de grupo o trabajos en equipo) para facilitar la comprensión de los temas.'),
  (7,  'El profesor proporciona mayores referencias sobre los temas que se les dificulta a los alumnos.'),
  (8,  'El profesor responde todas las preguntas formuladas por los alumnos.'),
  (9,  'El profesor muestra disposición para atender a los alumnos dentro y fuera de clase para resolver y aclarar preguntas o dudas en temas que te interesen.'),
  (10, 'El nivel de dificultad de los ejemplos de clase es congruente con el de los exámenes.'),
  (11, 'El profesor entra a tiempo a clase.'),
  (12, 'El profesor fomenta el auto-aprendizaje o actividades de lectura.')
) as v (numero, texto)
where c.nombre = 'Evaluación docente'
  and c.version = 1
on conflict (id_cuestionario, numero) do nothing;

-- Grupo de ejemplo (editable desde la interfaz)
insert into public.grupo (clave, num_alumnos)
values ('GTI171', 30)
on conflict (clave) do nothing;

-- Imparticiones del grupo de ejemplo.
insert into public.imparticion (id_grupo, id_profesor, id_materia)
select g.id_grupo, p.id_profesor, m.id_materia
from public.grupo g
cross join (values
  ('Idioma Extranjero',                                  'Verónica',        'Hernández Monzón'),
  ('Seguridad Informática',                              'José Gerardo',    'Reyna Ibarra'),
  ('Ética y Legislación en Tecnologías de la Información','Víctor Noel',    'García Valencia'),
  ('Formulación de Proyectos de Tecnologías',             'Juana Andrea',    'Godoy Barrera'),
  ('Fundamentos de Inteligencia Artificial',              'Eric',            'Domenzain Morales'),
  ('Habilidades Gerenciales',                             'Beatriz',         'Guerrero Aguilar'),
  ('Inglés VI',                                           'César Alejandro', 'Salazar Delgado'),
  ('Base de Datos en la Nube',                            'Ricardo',         'Muro Gómez')
) as v (materia, nombre, apellidos)
join public.materia m on m.nombre = v.materia
join public.profesor p on p.nombre = v.nombre and p.apellidos = v.apellidos
where g.clave = 'GTI171'
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Administrador
--
-- 1. Crea el usuario en Supabase → Authentication → Users.
-- 2. Ejecuta en el SQL Editor:
--
--      select public.fn_promover_admin('tu-correo@ejemplo.com');
--
-- 3. Desactiva "Allow new users to sign up" en Authentication → Providers.
-- ---------------------------------------------------------------------
