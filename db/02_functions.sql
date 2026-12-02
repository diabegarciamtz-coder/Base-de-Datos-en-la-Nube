-- =====================================================================
-- 02_functions.sql
-- Lógica de negocio: entrada anónima, consecutivo atómico, envío atómico,
-- reportes y administración de sesiones.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.fn_es_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_perfil a
    where a.id = auth.uid()
      and a.activo
  );
$$;

comment on function public.fn_es_admin() is
  'Devuelve true si el usuario autenticado tiene perfil de administrador activo.';

-- Registra un administrador a partir de un usuario ya creado en Supabase Auth.
-- Solo se ejecuta desde el SQL Editor / service role.
create or replace function public.fn_promover_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid;
  v_nombre text;
begin
  select u.id, coalesce(u.raw_user_meta_data ->> 'nombre', u.email)
    into v_id, v_nombre
  from auth.users u
  where lower(u.email) = lower(btrim(p_email));

  if v_id is null then
    raise exception 'No existe un usuario con el correo %', p_email;
  end if;

  insert into public.admin_perfil (id, nombre, activo)
  values (v_id, v_nombre, true)
  on conflict (id) do update set activo = true;
end;
$$;

-- ---------------------------------------------------------------------
-- Validaciones de integridad
-- ---------------------------------------------------------------------

-- Dos sesiones del mismo grupo no pueden traslaparse en el tiempo.
create or replace function public.fn_validar_traslape()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1
    from public.sesion s
    where s.id_grupo = new.id_grupo
      and s.id_sesion <> coalesce(new.id_sesion, -1)
      and tstzrange(s.inicio, s.fin, '[)') && tstzrange(new.inicio, new.fin, '[)')
  ) then
    raise exception 'Ya existe una sesión para ese grupo en ese horario.'
      using errcode = '23505';
  end if;
  return new;
end;
$$;

-- Bitácora automática de la sesión.
create or replace function public.fn_log_sesion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.sesion_evento (id_sesion, accion, id_admin)
    values (new.id_sesion, 'creada', auth.uid());
  elsif new.estado is distinct from old.estado
     and new.estado in ('abierta', 'cerrada') then
    insert into public.sesion_evento (id_sesion, accion, id_admin)
    values (new.id_sesion, new.estado, auth.uid());
  end if;
  return new;
end;
$$;

-- Una respuesta solo puede pertenecer al grupo y al cuestionario de su sesión.
create or replace function public.fn_validar_respuesta()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id_sesion integer;
  v_id_grupo integer;
  v_id_cuestionario integer;
  v_enviada timestamptz;
begin
  select p.id_sesion, p.enviada_en, s.id_grupo, s.id_cuestionario
    into v_id_sesion, v_enviada, v_id_grupo, v_id_cuestionario
  from public.participacion p
  join public.sesion s on s.id_sesion = p.id_sesion
  where p.id_participacion = new.id_participacion;

  if v_id_sesion is null then
    raise exception 'La participación no existe.';
  end if;
  if v_enviada is not null then
    raise exception 'La participación ya fue enviada y no admite cambios.';
  end if;
  if not exists (
    select 1 from public.imparticion i
    where i.id_imparticion = new.id_imparticion
      and i.id_grupo = v_id_grupo
      and i.activo
  ) then
    raise exception 'La impartición no pertenece al grupo de la sesión.';
  end if;
  if not exists (
    select 1 from public.pregunta q
    where q.id_pregunta = new.id_pregunta
      and q.id_cuestionario = v_id_cuestionario
  ) then
    raise exception 'La pregunta no pertenece al cuestionario de la sesión.';
  end if;
  return new;
end;
$$;

create or replace function public.fn_validar_comentario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id_grupo integer;
  v_enviada timestamptz;
begin
  select p.enviada_en, s.id_grupo
    into v_enviada, v_id_grupo
  from public.participacion p
  join public.sesion s on s.id_sesion = p.id_sesion
  where p.id_participacion = new.id_participacion;

  if v_id_grupo is null then
    raise exception 'La participación no existe.';
  end if;
  if v_enviada is not null then
    raise exception 'La participación ya fue enviada y no admite cambios.';
  end if;
  if not exists (
    select 1 from public.imparticion i
    where i.id_imparticion = new.id_imparticion
      and i.id_grupo = v_id_grupo
      and i.activo
  ) then
    raise exception 'La impartición no pertenece al grupo de la sesión.';
  end if;
  return new;
end;
$$;

-- Cierra las sesiones cuyo horario ya terminó.
create or replace function public.fn_cerrar_vencidas()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cerradas integer;
begin
  update public.sesion
     set estado = 'cerrada',
         cerrada_en = coalesce(cerrada_en, now())
   where estado = 'abierta'
     and now() >= fin;
  get diagnostics v_cerradas = row_count;
  return v_cerradas;
end;
$$;

-- ---------------------------------------------------------------------
-- Formulario de una sesión (profesores del grupo + preguntas)
-- ---------------------------------------------------------------------
create or replace function public.fn_formulario_sesion(p_id_sesion integer)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'sesiones', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id_imparticion', i.id_imparticion,
                 'profesor', pr.nombre || ' ' || pr.apellidos,
                 'materia', m.nombre
               )
               order by m.nombre
             )
      from public.imparticion i
      join public.profesor pr on pr.id_profesor = i.id_profesor
      join public.materia m on m.id_materia = i.id_materia
      where i.id_grupo = (select g.id_grupo from public.sesion g where g.id_sesion = p_id_sesion)
        and i.activo
    ), '[]'::jsonb),
    'preguntas', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'id_pregunta', q.id_pregunta,
                 'numero', q.numero,
                 'texto', q.texto
               )
               order by q.numero
             )
      from public.pregunta q
      where q.id_cuestionario = (
        select s.id_cuestionario from public.sesion s where s.id_sesion = p_id_sesion
      )
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------
-- Entrada anónima del alumno
-- ---------------------------------------------------------------------
create or replace function public.fn_entrar_sesion(p_clave text, p_huella text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_clave text := upper(btrim(coalesce(p_clave, '')));
  v_huella text;
  v_grupo public.grupo%rowtype;
  v_sesion public.sesion%rowtype;
  v_part public.participacion%rowtype;
  v_token uuid;
  v_numero integer;
begin
  if v_clave = '' then
    return jsonb_build_object(
      'ok', false, 'codigo', 'SIN_GRUPO',
      'mensaje', 'Escribe la clave de tu grupo.'
    );
  end if;

  if p_huella is null
     or length(btrim(p_huella)) < 8
     or length(btrim(p_huella)) > 128 then
    return jsonb_build_object(
      'ok', false, 'codigo', 'DISPOSITIVO_INVALIDO',
      'mensaje', 'No pudimos identificar este dispositivo. Recarga la página.'
    );
  end if;
  v_huella := md5(btrim(p_huella));

  select * into v_grupo
  from public.grupo
  where clave = v_clave and activo;

  if not found then
    return jsonb_build_object(
      'ok', false, 'codigo', 'GRUPO_INEXISTENTE',
      'mensaje', 'La clave del grupo no existe.'
    );
  end if;

  perform public.fn_cerrar_vencidas();

  select * into v_sesion
  from public.sesion
  where id_grupo = v_grupo.id_grupo
    and estado in ('programada', 'abierta')
    and now() >= inicio
    and now() < fin
  order by inicio desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok', false, 'codigo', 'SIN_SESION',
      'mensaje', 'No hay una evaluación activa para el grupo ' || v_grupo.clave || ' en este momento.'
    );
  end if;

  if v_sesion.estado = 'programada' then
    update public.sesion
       set estado = 'abierta',
           abierta_en = now(),
           abierta_por = auth.uid()
     where id_sesion = v_sesion.id_sesion
       and estado = 'programada';
  end if;

  select * into v_part
  from public.participacion
  where id_sesion = v_sesion.id_sesion
    and huella = v_huella;

  if found then
    if v_part.enviada_en is not null then
      return jsonb_build_object(
        'ok', false, 'codigo', 'YA_ENVIADA',
        'mensaje', 'Ya enviaste la evaluación desde este dispositivo.'
      );
    end if;
    v_numero := v_part.numero;
    v_token := v_part.token;
  else
    begin
      select contador_participantes
        into v_numero
      from public.sesion
      where id_sesion = v_sesion.id_sesion
      for update;

      v_numero := v_numero + 1;

      insert into public.participacion (id_sesion, numero, huella)
      values (v_sesion.id_sesion, v_numero, v_huella)
      returning token into v_token;

      update public.sesion
         set contador_participantes = v_numero
       where id_sesion = v_sesion.id_sesion;
    exception when unique_violation then
      select * into v_part
      from public.participacion
      where id_sesion = v_sesion.id_sesion
        and huella = v_huella;

      if v_part.enviada_en is not null then
        return jsonb_build_object(
          'ok', false, 'codigo', 'YA_ENVIADA',
          'mensaje', 'Ya enviaste la evaluación desde este dispositivo.'
        );
      end if;
      v_numero := v_part.numero;
      v_token := v_part.token;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'codigo', 'OK',
    'token', v_token,
    'numero', v_numero,
    'participacion', v_grupo.clave || '_' || v_numero,
    'grupo', v_grupo.clave,
    'num_alumnos', v_grupo.num_alumnos,
    'sesion', jsonb_build_object(
      'id_sesion', v_sesion.id_sesion,
      'inicio', v_sesion.inicio,
      'fin', v_sesion.fin
    ),
    'formulario', public.fn_formulario_sesion(v_sesion.id_sesion)
  );
end;
$$;

-- Recupera el estado de una participación (recarga de página).
create or replace function public.fn_participacion(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_part public.participacion%rowtype;
  v_sesion public.sesion%rowtype;
  v_grupo public.grupo%rowtype;
begin
  select * into v_part
  from public.participacion
  where token = p_token;

  if not found then
    return jsonb_build_object(
      'ok', false, 'codigo', 'TOKEN_INVALIDO',
      'mensaje', 'Este enlace ya no es válido. Vuelve a entrar con la clave de tu grupo.'
    );
  end if;

  perform public.fn_cerrar_vencidas();

  select * into v_sesion from public.sesion where id_sesion = v_part.id_sesion;
  select * into v_grupo from public.grupo where id_grupo = v_sesion.id_grupo;

  return jsonb_build_object(
    'ok', true,
    'token', v_part.token,
    'numero', v_part.numero,
    'participacion', v_grupo.clave || '_' || v_part.numero,
    'grupo', v_grupo.clave,
    'num_alumnos', v_grupo.num_alumnos,
    'enviada', v_part.enviada_en is not null,
    'sesion_abierta', v_sesion.estado = 'abierta' and now() >= v_sesion.inicio and now() < v_sesion.fin,
    'sesion', jsonb_build_object(
      'id_sesion', v_sesion.id_sesion,
      'inicio', v_sesion.inicio,
      'fin', v_sesion.fin
    ),
    'formulario', public.fn_formulario_sesion(v_sesion.id_sesion)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Envío atómico de la evaluación
-- ---------------------------------------------------------------------
create or replace function public.fn_enviar_encuesta(
  p_token uuid,
  p_respuestas jsonb,
  p_comentarios jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_part public.participacion%rowtype;
  v_sesion public.sesion%rowtype;
  v_preguntas integer;
  v_imparticiones integer;
  v_esperadas integer;
  v_total integer;
  v_validas integer;
begin
  select * into v_part
  from public.participacion
  where token = p_token
  for update;

  if not found then
    return jsonb_build_object(
      'ok', false, 'codigo', 'TOKEN_INVALIDO',
      'mensaje', 'Este enlace ya no es válido.'
    );
  end if;

  if v_part.enviada_en is not null then
    return jsonb_build_object(
      'ok', true, 'codigo', 'YA_ENVIADA',
      'mensaje', 'Esta evaluación ya fue enviada.',
      'participacion', v_part.numero
    );
  end if;

  select * into v_sesion from public.sesion where id_sesion = v_part.id_sesion;

  if v_sesion.estado <> 'abierta' or now() < v_sesion.inicio or now() >= v_sesion.fin then
    return jsonb_build_object(
      'ok', false, 'codigo', 'SESION_CERRADA',
      'mensaje', 'La evaluación ya cerró. No se registraron respuestas.'
    );
  end if;

  if p_respuestas is null or jsonb_typeof(p_respuestas) <> 'array' then
    return jsonb_build_object(
      'ok', false, 'codigo', 'RESPUESTAS_INVALIDAS',
      'mensaje', 'El formato de las respuestas no es válido.'
    );
  end if;

  if p_comentarios is not null and jsonb_typeof(p_comentarios) <> 'array' then
    return jsonb_build_object(
      'ok', false, 'codigo', 'COMENTARIOS_INVALIDOS',
      'mensaje', 'El formato de los comentarios no es válido.'
    );
  end if;

  select count(*) into v_preguntas
  from public.pregunta
  where id_cuestionario = v_sesion.id_cuestionario;

  select count(*) into v_imparticiones
  from public.imparticion
  where id_grupo = v_sesion.id_grupo and activo;

  v_esperadas := v_preguntas * v_imparticiones;

  if v_esperadas = 0 then
    return jsonb_build_object(
      'ok', false, 'codigo', 'SIN_FORMULARIO',
      'mensaje', 'La evaluación no tiene preguntas o profesores configurados.'
    );
  end if;

  select count(*) into v_total
  from jsonb_to_recordset(p_respuestas)
       as x (id_imparticion integer, id_pregunta integer, puntuacion integer);

  if v_total <> v_esperadas then
    return jsonb_build_object(
      'ok', false, 'codigo', 'RESPUESTAS_INCOMPLETAS',
      'mensaje', 'Debes calificar todas las preguntas de todos los profesores.'
    );
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_respuestas)
         as x (id_imparticion integer, id_pregunta integer, puntuacion integer)
    where x.puntuacion is null
       or x.puntuacion < 1
       or x.puntuacion > 10
  ) then
    return jsonb_build_object(
      'ok', false, 'codigo', 'PUNTUACION_INVALIDA',
      'mensaje', 'Cada calificación debe ser un entero entre 1 y 10.'
    );
  end if;

  select count(*) into v_validas
  from (
    select distinct id_imparticion, id_pregunta
    from jsonb_to_recordset(p_respuestas)
         as x (id_imparticion integer, id_pregunta integer, puntuacion integer)
  ) e
  join public.imparticion i
    on i.id_imparticion = e.id_imparticion
   and i.id_grupo = v_sesion.id_grupo
   and i.activo
  join public.pregunta q
    on q.id_pregunta = e.id_pregunta
   and q.id_cuestionario = v_sesion.id_cuestionario;

  if v_validas <> v_esperadas then
    return jsonb_build_object(
      'ok', false, 'codigo', 'RESPUESTAS_INVALIDAS',
      'mensaje', 'Hay calificaciones repetidas o que no pertenecen a esta evaluación.'
    );
  end if;

  -- Valida TODOS los comentarios antes de escribir nada: si algo falla, la
  -- función retorna sin haber insertado respuestas (no hay commits parciales).
  if p_comentarios is not null and jsonb_array_length(p_comentarios) > 0 then
    if exists (
      select 1
      from jsonb_to_recordset(p_comentarios) as c (id_imparticion integer, texto text)
      where c.texto is not null and length(btrim(c.texto)) > 500
    ) then
      return jsonb_build_object(
        'ok', false, 'codigo', 'COMENTARIO_LARGO',
        'mensaje', 'Cada comentario admite como máximo 500 caracteres.'
      );
    end if;

    if exists (
      select 1
      from jsonb_to_recordset(p_comentarios) as c (id_imparticion integer, texto text)
      group by c.id_imparticion
      having count(*) > 1
    ) then
      return jsonb_build_object(
        'ok', false, 'codigo', 'COMENTARIO_DUPLICADO',
        'mensaje', 'Solo se permite un comentario por profesor.'
      );
    end if;

    if exists (
      select 1
      from jsonb_to_recordset(p_comentarios) as c (id_imparticion integer, texto text)
      left join public.imparticion i
        on i.id_imparticion = c.id_imparticion
       and i.id_grupo = v_sesion.id_grupo
       and i.activo
      where i.id_imparticion is null
    ) then
      return jsonb_build_object(
        'ok', false, 'codigo', 'COMENTARIO_INVALIDO',
        'mensaje', 'Hay un comentario para un profesor que no pertenece al grupo.'
      );
    end if;
  end if;

  insert into public.respuesta (id_participacion, id_imparticion, id_pregunta, puntuacion)
  select v_part.id_participacion, x.id_imparticion, x.id_pregunta, x.puntuacion
  from jsonb_to_recordset(p_respuestas)
       as x (id_imparticion integer, id_pregunta integer, puntuacion integer);

  if p_comentarios is not null and jsonb_array_length(p_comentarios) > 0 then
    insert into public.comentario (id_participacion, id_imparticion, texto)
    select v_part.id_participacion, c.id_imparticion, btrim(c.texto)
    from jsonb_to_recordset(p_comentarios) as c (id_imparticion integer, texto text)
    where c.texto is not null and btrim(c.texto) <> '';
  end if;

  update public.participacion
     set enviada_en = now()
   where id_participacion = v_part.id_participacion;

  return jsonb_build_object(
    'ok', true,
    'codigo', 'ENVIADA',
    'mensaje', 'Evaluación registrada.',
    'participacion', v_part.numero,
    'respuestas', v_total
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Administración de sesiones
-- ---------------------------------------------------------------------
create or replace function public.fn_crear_sesion(
  p_id_grupo integer,
  p_id_cuestionario integer,
  p_inicio timestamptz,
  p_fin timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion public.sesion%rowtype;
  v_estado text;
begin
  if not public.fn_es_admin() then
    raise exception 'Solo un administrador puede crear sesiones.' using errcode = '42501';
  end if;

  if p_fin <= p_inicio then
    raise exception 'La hora de fin debe ser posterior a la de inicio.' using errcode = '22007';
  end if;

  if not exists (select 1 from public.grupo where id_grupo = p_id_grupo and activo) then
    raise exception 'El grupo no existe o está inactivo.' using errcode = '23503';
  end if;

  if not exists (select 1 from public.cuestionario where id_cuestionario = p_id_cuestionario) then
    raise exception 'El cuestionario no existe.' using errcode = '23503';
  end if;

  perform public.fn_cerrar_vencidas();

  v_estado := case
    when now() >= p_inicio and now() < p_fin then 'abierta'
    else 'programada'
  end;

  if v_estado = 'abierta' then
    update public.sesion
       set estado = 'cerrada', cerrada_en = coalesce(cerrada_en, now())
     where id_grupo = p_id_grupo and estado = 'abierta';
  end if;

  insert into public.sesion (id_grupo, id_cuestionario, inicio, fin, estado, creada_por, abierta_por, abierta_en)
  values (
    p_id_grupo, p_id_cuestionario, p_inicio, p_fin, v_estado, auth.uid(),
    case when v_estado = 'abierta' then auth.uid() end,
    case when v_estado = 'abierta' then now() end
  )
  returning * into v_sesion;

  return to_jsonb(v_sesion);
end;
$$;

create or replace function public.fn_abrir_sesion(p_id_sesion integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion public.sesion%rowtype;
begin
  if not public.fn_es_admin() then
    raise exception 'Solo un administrador puede abrir sesiones.' using errcode = '42501';
  end if;

  select * into v_sesion from public.sesion where id_sesion = p_id_sesion for update;
  if not found then
    raise exception 'La sesión no existe.' using errcode = '23503';
  end if;

  update public.sesion
     set estado = 'cerrada', cerrada_en = coalesce(cerrada_en, now())
   where id_grupo = v_sesion.id_grupo
     and estado = 'abierta'
     and id_sesion <> p_id_sesion;

  update public.sesion
     set estado = 'abierta',
         abierta_en = now(),
         abierta_por = auth.uid(),
         cerrada_en = null,
         cerrada_por = null
   where id_sesion = p_id_sesion
  returning * into v_sesion;

  return to_jsonb(v_sesion);
end;
$$;

create or replace function public.fn_cerrar_sesion(p_id_sesion integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion public.sesion%rowtype;
begin
  if not public.fn_es_admin() then
    raise exception 'Solo un administrador puede cerrar sesiones.' using errcode = '42501';
  end if;

  update public.sesion
     set estado = 'cerrada',
         cerrada_en = coalesce(cerrada_en, now()),
         cerrada_por = auth.uid()
   where id_sesion = p_id_sesion
     and estado = 'abierta'
  returning * into v_sesion;

  if not found then
    select * into v_sesion from public.sesion where id_sesion = p_id_sesion;
  end if;

  if v_sesion.id_sesion is null then
    raise exception 'La sesión no existe.' using errcode = '23503';
  end if;

  return to_jsonb(v_sesion);
end;
$$;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
drop trigger if exists trg_sesion_traslape on public.sesion;
create trigger trg_sesion_traslape
  before insert or update of id_grupo, inicio, fin on public.sesion
  for each row execute function public.fn_validar_traslape();

drop trigger if exists trg_sesion_bitacora on public.sesion;
create trigger trg_sesion_bitacora
  after insert or update of estado on public.sesion
  for each row execute function public.fn_log_sesion();

drop trigger if exists trg_respuesta_valida on public.respuesta;
create trigger trg_respuesta_valida
  before insert on public.respuesta
  for each row execute function public.fn_validar_respuesta();

drop trigger if exists trg_comentario_valido on public.comentario;
create trigger trg_comentario_valido
  before insert on public.comentario
  for each row execute function public.fn_validar_comentario();

-- ---------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------
revoke all on function public.fn_formulario_sesion(integer) from public, anon, authenticated;
revoke all on function public.fn_cerrar_vencidas() from public, anon, authenticated;
revoke all on function public.fn_validar_traslape() from public, anon, authenticated;
revoke all on function public.fn_log_sesion() from public, anon, authenticated;
revoke all on function public.fn_validar_respuesta() from public, anon, authenticated;
revoke all on function public.fn_validar_comentario() from public, anon, authenticated;
revoke all on function public.fn_promover_admin(text) from public, anon, authenticated;

revoke all on function public.fn_entrar_sesion(text, text) from public;
revoke all on function public.fn_participacion(uuid) from public;
revoke all on function public.fn_enviar_encuesta(uuid, jsonb, jsonb) from public;
revoke all on function public.fn_es_admin() from public;
revoke all on function public.fn_crear_sesion(integer, integer, timestamptz, timestamptz) from public;
revoke all on function public.fn_abrir_sesion(integer) from public;
revoke all on function public.fn_cerrar_sesion(integer) from public;

grant execute on function public.fn_entrar_sesion(text, text) to anon, authenticated;
grant execute on function public.fn_participacion(uuid) to anon, authenticated;
grant execute on function public.fn_enviar_encuesta(uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.fn_es_admin() to authenticated;
grant execute on function public.fn_crear_sesion(integer, integer, timestamptz, timestamptz) to authenticated;
grant execute on function public.fn_abrir_sesion(integer) to authenticated;
grant execute on function public.fn_cerrar_sesion(integer) to authenticated;
