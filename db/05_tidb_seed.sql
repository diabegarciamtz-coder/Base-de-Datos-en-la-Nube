-- 05_tidb_seed.sql - Datos migratorios para TiDB/MySQL 8 (idempotente)

insert ignore into materia (nombre) values
  ('Idioma Extranjero'),
  ('Seguridad Informatica'),
  ('Etica y Legislacion en Tecnologias de la Informacion'),
  ('Formulacion de Proyectos de Tecnologias'),
  ('Fundamentos de Inteligencia Artificial'),
  ('Habilidades Gerenciales'),
  ('Ingles VI'),
  ('Base de Datos en la Nube');

insert into profesor (nombre, apellidos)
select t.nombre, t.apellidos from (
  select 'Veronica' nombre, 'Hernandez Monzon' apellidos
  union all select 'Josue Gerardo','Reyna Ibarra'
  union all select 'Victor Noel','Garcia Valencia'
  union all select 'Juana Andrea','Godoy Barrera'
  union all select 'Eric','Domenzain Morales'
  union all select 'Beatriz','Guerrero Aguilar'
  union all select 'Cesar Alejandro','Salazar Delgado'
  union all select 'Ricardo','Muro Gomez'
) t
where not exists (select 1 from profesor limit 1);

insert into cuestionario (nombre, version, estado)
select 'Evaluacion docente', 1, 'activo'
where not exists (select 1 from cuestionario where nombre='Evaluacion docente' and version=1);

insert into version_cuestionario (numero_version, estado, usuario_creador, notas_cambio)
select 1, 'vigente', NULL, 'Version migrada desde seed original; 12 preguntas; grupo GTI171 con 8 imparticiones'
where not exists (select 1 from version_cuestionario where numero_version=1);

insert into pregunta (id_cuestionario, numero, texto)
select c.id_cuestionario, t.numero, t.texto
from cuestionario c
join (
  select 1 numero, 'El profesor expone los contenidos y practicas de su asignatura de manera clara, gradual y congruente.' texto
  union all select 2, 'El profesor proporciona orientacion y apoyo a los alumnos con problemas de aprendizaje.'
  union all select 3, 'Propicia un ambiente de confianza y de participacion durante la clase.'
  union all select 4, 'Establece controles de evaluacion del aprendizaje considerando: examenes parciales, participacion, trabajos, praticas, etc.'
  union all select 5, 'El profesor da seguimiento al programa, considerando los propositos y contenidos, a fin de lograr el saber, el saber hacer y el saber ser.'
  union all select 6, 'El profesor emplea metodos didacticos (graficas, folletos, acetatos, ilustraciones, dinamicas de grupo o trabajos en equipo) para facilitar la comprension de los temas.'
  union all select 7, 'El profesor proporciona mayores referencias sobre los temas que se les dificulta a los alumnos.'
  union all select 8, 'El profesor responde todas las preguntas formuladas por los alumnos.'
  union all select 9, 'El profesor muestra disposicion para atender a los alumnos dentro y fuera de clase para resolver y aclarar preguntas o dudas en temas que te interesen.'
  union all select 10, 'El nivel de dificultad de los ejemplos de clase es congruente con el de los examenes.'
  union all select 11, 'El profesor entra a tiempo a clase.'
  union all select 12, 'El profesor fomenta el auto-aprendizaje o actividades de lectura.'
) t on 1=1
where c.nombre='Evaluacion docente' and c.version=1
  and not exists (select 1 from pregunta p2 where p2.id_cuestionario=c.id_cuestionario and p2.numero=t.numero);

insert into pregunta_version (id_version, numero, texto, activa)
select v.id_version, t.numero, t.texto, 1
from version_cuestionario v
join (
  select 1 numero, 'El profesor expone los contenidos y practicas de su asignatura de manera clara, gradual y congruente.' texto
  union all select 2, 'El profesor proporciona orientacion y apoyo a los alumnos con problemas de aprendizaje.'
  union all select 3, 'Propicia un ambiente de confianza y de participacion durante la clase.'
  union all select 4, 'Establece controles de evaluacion del aprendizaje considerando: examenes parciales, participacion, trabajos, praticas, etc.'
  union all select 5, 'El profesor da seguimiento al programa, considerando los propositos y contenidos, a fin de lograr el saber, el saber hacer y el saber ser.'
  union all select 6, 'El profesor emplea metodos didacticos (graficas, folletos, acetatos, ilustraciones, dinamicas de grupo o trabajos en equipo) para facilitar la comprension de los temas.'
  union all select 7, 'El profesor proporciona mayores referencias sobre los temas que se les dificulta a los alumnos.'
  union all select 8, 'El profesor responde todas las preguntas formuladas por los alumnos.'
  union all select 9, 'El profesor muestra disposicion para atender a los alumnos dentro y fuera de clase para resolver y aclarar preguntas o dudas en temas que te interesen.'
  union all select 10, 'El nivel de dificultad de los ejemplos de clase es congruente con el de los examenes.'
  union all select 11, 'El profesor entra a tiempo a clase.'
  union all select 12, 'El profesor fomenta el auto-aprendizaje o actividades de lectura.'
) t on 1=1
where v.numero_version=1
  and not exists (select 1 from pregunta_version pv where pv.id_version=v.id_version and pv.numero=t.numero);

insert into grupo (clave, num_alumnos)
select 'GTI171', 30
where not exists (select 1 from grupo where clave='GTI171');

insert into imparticion (id_grupo, id_profesor, id_materia)
select g.id_grupo, p.id_profesor, m.id_materia
from grupo g
join (
  select 'Idioma Extranjero' materia, 'Veronica' nombre, 'Hernandez Monzon' apellidos
  union all select 'Seguridad Informatica','Josue Gerardo','Reyna Ibarra'
  union all select 'Etica y Legislacion en Tecnologias de la Informacion','Victor Noel','Garcia Valencia'
  union all select 'Formulacion de Proyectos de Tecnologias','Juana Andrea','Godoy Barrera'
  union all select 'Fundamentos de Inteligencia Artificial','Eric','Domenzain Morales'
  union all select 'Habilidades Gerenciales','Beatriz','Guerrero Aguilar'
  union all select 'Ingles VI','Cesar Alejandro','Salazar Delgado'
  union all select 'Base de Datos en la Nube','Ricardo','Muro Gomez'
) t on 1=1
join materia m on m.nombre = t.materia
join profesor p on p.nombre = t.nombre and p.apellidos = t.apellidos
where g.clave='GTI171'
  and not exists (select 1 from imparticion i2 where i2.id_grupo=g.id_grupo and i2.id_profesor=p.id_profesor and i2.id_materia=m.id_materia);

insert into version_actual (id_version)
select id_version from version_cuestionario where numero_version=1
and not exists (select 1 from version_actual va where va.id_version = version_cuestionario.id_version);
