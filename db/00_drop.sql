-- =====================================================================
-- 00_drop.sql
-- Elimina el esquema anterior y el rediseño previo.
-- SOLO se ejecuta con: npm run db:reset
-- ¡Es destructivo! No lo corras contra datos que quieras conservar.
-- =====================================================================

-- Vistas del rediseño
drop view if exists public.v_reporte_profesor cascade;
drop view if exists public.v_reporte_imparticion cascade;
drop view if exists public.v_reporte_alumno cascade;
drop view if exists public.v_reporte_pregunta cascade;
drop view if exists public.v_comentario_etiquetado cascade;
drop view if exists public.v_participacion cascade;
drop view if exists public.v_sesion_actual cascade;

-- Tablas del rediseño (orden inverso a las dependencias)
drop table if exists public.sesion_evento cascade;
drop table if exists public.comentario cascade;
drop table if exists public.respuesta cascade;
drop table if exists public.participacion cascade;
drop table if exists public.sesion cascade;
drop table if exists public.pregunta cascade;
drop table if exists public.cuestionario cascade;
drop table if exists public.imparticion cascade;
drop table if exists public.grupo cascade;
drop table if exists public.profesor cascade;
drop table if exists public.materia cascade;
drop table if exists public.admin_perfil cascade;

-- Tablas del esquema viejo
drop table if exists public.encuesta cascade;
drop table if exists public.sesion_evaluacion cascade;
drop table if exists public.inscripcion cascade;
drop table if exists public.alumno cascade;
drop table if exists public.cuenta cascade;
