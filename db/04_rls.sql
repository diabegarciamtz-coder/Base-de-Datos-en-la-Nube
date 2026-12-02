-- =====================================================================
-- 04_rls.sql
-- Seguridad a nivel de fila.
--
-- Modelo:
--   · anon          → sin permisos sobre tablas. Solo puede ejecutar las
--                     funciones fn_entrar_sesion, fn_participacion y
--                     fn_enviar_encuesta.
--   · authenticated → solo si tiene fila activa en admin_perfil.
-- =====================================================================

-- El esquema sigue siendo visible, pero las tablas no.
grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Que las tablas futuras tampoco queden expuestas a anon.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- RLS en todas las tablas.
alter table public.admin_perfil   enable row level security;
alter table public.materia        enable row level security;
alter table public.profesor       enable row level security;
alter table public.grupo          enable row level security;
alter table public.imparticion    enable row level security;
alter table public.cuestionario   enable row level security;
alter table public.pregunta       enable row level security;
alter table public.sesion         enable row level security;
alter table public.sesion_evento  enable row level security;
alter table public.participacion  enable row level security;
alter table public.respuesta      enable row level security;
alter table public.comentario     enable row level security;

-- Una sola política: el administrador activo puede todo.
do $$
declare
  t text;
begin
  foreach t in array array[
    'admin_perfil', 'materia', 'profesor', 'grupo', 'imparticion',
    'cuestionario', 'pregunta', 'sesion', 'sesion_evento',
    'participacion', 'respuesta', 'comentario'
  ]
  loop
    execute format('drop policy if exists p_admin_total on public.%I', t);
    execute format(
      'create policy p_admin_total on public.%I
         for all
         to authenticated
         using (public.fn_es_admin())
         with check (public.fn_es_admin())',
      t
    );
  end loop;
end $$;

-- El alumno anónimo nunca consulta tablas: solo las funciones RPC.
revoke all on function public.fn_entrar_sesion(text, text) from anon;
revoke all on function public.fn_participacion(uuid) from anon;
revoke all on function public.fn_enviar_encuesta(uuid, jsonb, jsonb) from anon;

grant execute on function public.fn_entrar_sesion(text, text) to anon;
grant execute on function public.fn_participacion(uuid) to anon;
grant execute on function public.fn_enviar_encuesta(uuid, jsonb, jsonb) to anon;
