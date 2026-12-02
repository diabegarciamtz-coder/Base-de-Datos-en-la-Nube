-- =====================================================================
-- 03_views.sql
-- Vistas de consulta y de reporte. Todas usan security_invoker para que
-- las políticas RLS de las tablas base sigan aplicándose.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Sesiones
-- ---------------------------------------------------------------------
create or replace view public.v_sesion_resumen
with (security_invoker = true) as
select
  s.id_sesion,
  s.id_grupo,
  g.clave as grupo,
  g.num_alumnos,
  s.id_cuestionario,
  c.nombre as cuestionario,
  s.inicio,
  s.fin,
  (s.inicio at time zone 'America/Mexico_City')::date as fecha,
  s.estado,
  s.contador_participantes,
  (select count(*)
     from public.participacion p
    where p.id_sesion = s.id_sesion
      and p.enviada_en is not null) as enviadas,
  s.creada_en,
  s.abierta_en,
  s.cerrada_en
from public.sesion s
join public.grupo g on g.id_grupo = s.id_grupo
join public.cuestionario c on c.id_cuestionario = s.id_cuestionario;

-- Sesiones que en este instante admiten alumnos.
create or replace view public.v_sesion_actual
with (security_invoker = true) as
select *
from public.v_sesion_resumen
where estado in ('programada', 'abierta')
  and now() >= inicio
  and now() < fin;

-- ---------------------------------------------------------------------
-- Participaciones
-- ---------------------------------------------------------------------
create or replace view public.v_participacion
with (security_invoker = true) as
select
  p.id_participacion,
  p.id_sesion,
  s.id_grupo,
  g.clave as grupo,
  p.numero,
  g.clave || '_' || p.numero as codigo,
  p.creada_en,
  p.enviada_en,
  (p.enviada_en is not null) as enviada
from public.participacion p
join public.sesion s on s.id_sesion = p.id_sesion
join public.grupo g on g.id_grupo = s.id_grupo;

-- ---------------------------------------------------------------------
-- Reporte: una fila por alumno anónimo y profesor
-- ---------------------------------------------------------------------
create or replace view public.v_reporte_alumno
with (security_invoker = true) as
select
  s.id_sesion,
  s.id_grupo,
  i.id_imparticion,
  i.id_profesor,
  i.id_materia,
  p.id_participacion,
  g.clave || '_' || p.numero as codigo,
  jsonb_object_agg(q.numero::text, r.puntuacion order by q.numero) as puntajes,
  round(avg(r.puntuacion), 2) as promedio,
  max(c.texto) as comentario
from public.participacion p
join public.sesion s on s.id_sesion = p.id_sesion
join public.grupo g on g.id_grupo = s.id_grupo
join public.respuesta r on r.id_participacion = p.id_participacion
join public.imparticion i on i.id_imparticion = r.id_imparticion
join public.pregunta q on q.id_pregunta = r.id_pregunta
left join public.comentario c
  on c.id_participacion = p.id_participacion
 and c.id_imparticion = r.id_imparticion
where p.enviada_en is not null
group by
  s.id_sesion, s.id_grupo, i.id_imparticion, i.id_profesor, i.id_materia,
  p.id_participacion, g.clave, p.numero;

-- ---------------------------------------------------------------------
-- Reporte: promedio por pregunta y profesor
-- ---------------------------------------------------------------------
create or replace view public.v_reporte_pregunta
with (security_invoker = true) as
select
  s.id_sesion,
  s.id_grupo,
  r.id_imparticion,
  q.numero,
  round(avg(r.puntuacion), 2) as promedio,
  count(*) as respuestas
from public.respuesta r
join public.participacion p
  on p.id_participacion = r.id_participacion
 and p.enviada_en is not null
join public.sesion s on s.id_sesion = p.id_sesion
join public.pregunta q on q.id_pregunta = r.id_pregunta
group by s.id_sesion, s.id_grupo, r.id_imparticion, q.numero;

-- ---------------------------------------------------------------------
-- Reporte: resumen por sesión y profesor
-- ---------------------------------------------------------------------
create or replace view public.v_reporte_imparticion
with (security_invoker = true) as
select
  s.id_sesion,
  s.id_grupo,
  g.clave as grupo,
  g.num_alumnos,
  s.id_cuestionario,
  i.id_imparticion,
  i.id_profesor,
  pr.nombre || ' ' || pr.apellidos as profesor,
  i.id_materia,
  m.nombre as materia,
  (s.inicio at time zone 'America/Mexico_City')::date as fecha,
  s.inicio,
  s.fin,
  (select count(*)
     from public.participacion p
    where p.id_sesion = s.id_sesion
      and p.enviada_en is not null) as encuestas,
  (select round(avg(r.puntuacion), 2)
     from public.respuesta r
     join public.participacion p2 on p2.id_participacion = r.id_participacion
    where p2.id_sesion = s.id_sesion
      and p2.enviada_en is not null
      and r.id_imparticion = i.id_imparticion) as promedio_general
from public.sesion s
join public.grupo g on g.id_grupo = s.id_grupo
join public.imparticion i on i.id_grupo = s.id_grupo and i.activo
join public.profesor pr on pr.id_profesor = i.id_profesor
join public.materia m on m.id_materia = i.id_materia
where s.estado <> 'programada';

-- ---------------------------------------------------------------------
-- Reporte: totales por profesor (todas sus materias y grupos)
-- ---------------------------------------------------------------------
create or replace view public.v_reporte_profesor
with (security_invoker = true) as
select
  i.id_profesor,
  pr.nombre || ' ' || pr.apellidos as profesor,
  g.id_grupo,
  g.clave as grupo,
  g.num_alumnos,
  m.id_materia,
  m.nombre as materia,
  count(distinct s.id_sesion) filter (where p.enviada_en is not null) as sesiones,
  count(distinct p.id_participacion) as encuestas,
  round(avg(r.puntuacion), 2) as promedio_general
from public.imparticion i
join public.profesor pr on pr.id_profesor = i.id_profesor
join public.materia m on m.id_materia = i.id_materia
join public.grupo g on g.id_grupo = i.id_grupo
join public.sesion s on s.id_grupo = g.id_grupo
left join public.participacion p
  on p.id_sesion = s.id_sesion
 and p.enviada_en is not null
left join public.respuesta r
  on r.id_participacion = p.id_participacion
 and r.id_imparticion = i.id_imparticion
group by
  i.id_profesor, pr.nombre, pr.apellidos,
  g.id_grupo, g.clave, g.num_alumnos,
  m.id_materia, m.nombre;

-- ---------------------------------------------------------------------
-- Reporte: comentarios etiquetados "GTI171_2: texto"
-- ---------------------------------------------------------------------
create or replace view public.v_comentario_etiquetado
with (security_invoker = true) as
select
  c.id_comentario,
  p.id_sesion,
  s.id_grupo,
  c.id_imparticion,
  i.id_profesor,
  i.id_materia,
  g.clave || '_' || p.numero as codigo,
  c.texto,
  g.clave || '_' || p.numero || ': ' || c.texto as texto_etiquetado
from public.comentario c
join public.participacion p on p.id_participacion = c.id_participacion
join public.sesion s on s.id_sesion = p.id_sesion
join public.grupo g on g.id_grupo = s.id_grupo
join public.imparticion i on i.id_imparticion = c.id_imparticion
where p.enviada_en is not null;

-- ---------------------------------------------------------------------
-- Permisos de lectura
-- ---------------------------------------------------------------------
revoke all on public.v_sesion_resumen from anon;
revoke all on public.v_sesion_actual from anon;
revoke all on public.v_participacion from anon;
revoke all on public.v_reporte_alumno from anon;
revoke all on public.v_reporte_pregunta from anon;
revoke all on public.v_reporte_imparticion from anon;
revoke all on public.v_reporte_profesor from anon;
revoke all on public.v_comentario_etiquetado from anon;

grant select on public.v_sesion_resumen to authenticated;
grant select on public.v_sesion_actual to authenticated;
grant select on public.v_participacion to authenticated;
grant select on public.v_reporte_alumno to authenticated;
grant select on public.v_reporte_pregunta to authenticated;
grant select on public.v_reporte_imparticion to authenticated;
grant select on public.v_reporte_profesor to authenticated;
grant select on public.v_comentario_etiquetado to authenticated;
