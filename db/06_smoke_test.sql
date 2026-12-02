-- =====================================================================
-- 06_smoke_test.sql
-- Prueba de humo del flujo completo. Se ejecuta dentro de una
-- transacción y termina con ROLLBACK: no deja datos.
--
--   npm run db:test
-- =====================================================================
begin;

insert into public.grupo (clave, num_alumnos) values ('ZZTEST', 3);

insert into public.profesor (nombre, apellidos) values ('ZZ', 'Prueba');

insert into public.materia (nombre) values ('ZZ Materia')
on conflict (nombre) do nothing;

insert into public.cuestionario (nombre, version, estado)
values ('ZZ Cuestionario', 1, 'borrador');

insert into public.pregunta (id_cuestionario, numero, texto)
select c.id_cuestionario, n, 'Pregunta de prueba ' || n
from public.cuestionario c
cross join generate_series(1, 2) as n
where c.nombre = 'ZZ Cuestionario' and c.version = 1;

insert into public.imparticion (id_grupo, id_profesor, id_materia)
select g.id_grupo, p.id_profesor, m.id_materia
from public.grupo g
join public.profesor p on p.nombre = 'ZZ' and p.apellidos = 'Prueba'
join public.materia m on m.nombre = 'ZZ Materia'
where g.clave = 'ZZTEST';

insert into public.sesion (id_grupo, id_cuestionario, inicio, fin, estado)
select g.id_grupo, c.id_cuestionario,
       now() - interval '5 minutes',
       now() + interval '1 hour',
       'abierta'
from public.grupo g
join public.cuestionario c on c.nombre = 'ZZ Cuestionario' and c.version = 1
where g.clave = 'ZZTEST';

do $$
declare
  v_res       jsonb;
  v_token     uuid;
  v_token2    uuid;
  v_imp       integer;
  v_p1        integer;
  v_p2        integer;
  v_num       integer;
  v_texto     text;
begin
  select i.id_imparticion into v_imp
  from public.imparticion i
  join public.grupo g on g.id_grupo = i.id_grupo
  where g.clave = 'ZZTEST';

  select q.id_pregunta into v_p1
  from public.pregunta q
  join public.cuestionario c on c.id_cuestionario = q.id_cuestionario
  where c.nombre = 'ZZ Cuestionario' and q.numero = 1;

  select q.id_pregunta into v_p2
  from public.pregunta q
  join public.cuestionario c on c.id_cuestionario = q.id_cuestionario
  where c.nombre = 'ZZ Cuestionario' and q.numero = 2;

  -- 1. Primera entrada: debe ser ZZTEST_1
  v_res := public.fn_entrar_sesion('zztest', 'dispositivo-0001');
  assert (v_res ->> 'ok')::boolean, 'La primera entrada falló: ' || v_res::text;
  assert v_res ->> 'participacion' = 'ZZTEST_1',
         'Se esperaba ZZTEST_1 y llegó ' || (v_res ->> 'participacion');
  v_token := (v_res ->> 'token')::uuid;

  -- 2. Segunda entrada, otro dispositivo: ZZTEST_2
  v_res := public.fn_entrar_sesion('ZZTEST', 'dispositivo-0002');
  assert v_res ->> 'participacion' = 'ZZTEST_2',
         'Se esperaba ZZTEST_2 y llegó ' || (v_res ->> 'participacion');
  v_token2 := (v_res ->> 'token')::uuid;

  -- 3. Mismo dispositivo otra vez: conserva su número
  v_res := public.fn_entrar_sesion('ZZTEST', 'dispositivo-0001');
  assert v_res ->> 'participacion' = 'ZZTEST_1',
         'El mismo dispositivo debía conservar ZZTEST_1';

  -- 4. Grupo inexistente
  v_res := public.fn_entrar_sesion('NOEXISTE', 'dispositivo-0001');
  assert (v_res ->> 'ok')::boolean = false,
         'Un grupo inexistente no debía entrar';

  -- 5. Envío completo
  v_res := public.fn_enviar_encuesta(
    v_token,
    jsonb_build_array(
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p1, 'puntuacion', 9),
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p2, 'puntuacion', 8)
    ),
    jsonb_build_array(
      jsonb_build_object('id_imparticion', v_imp, 'texto', 'Muy buena clase')
    )
  );
  assert (v_res ->> 'ok')::boolean, 'El envío falló: ' || v_res::text;

  -- 6. Reenvío: idempotente
  v_res := public.fn_enviar_encuesta(v_token, '[]'::jsonb, '[]'::jsonb);
  assert v_res ->> 'codigo' = 'YA_ENVIADA', 'El reenvío debía ser idempotente';

  -- 6b. Un comentario inválido no debe dejar respuestas a medias.
  v_res := public.fn_enviar_encuesta(
    v_token2,
    jsonb_build_array(
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p1, 'puntuacion', 7),
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p2, 'puntuacion', 7)
    ),
    jsonb_build_array(
      jsonb_build_object('id_imparticion', 999999, 'texto', 'Profesor ajeno')
    )
  );
  assert v_res ->> 'codigo' = 'COMENTARIO_INVALIDO',
         'El comentario inválido debía rechazarse y llegó ' || (v_res ->> 'codigo');

  select count(*) into v_num from public.respuesta;
  assert v_num = 2, 'No debían quedar respuestas a medias; hay ' || v_num;

  -- 6c. Envío válido del segundo alumno.
  v_res := public.fn_enviar_encuesta(
    v_token2,
    jsonb_build_array(
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p1, 'puntuacion', 6),
      jsonb_build_object('id_imparticion', v_imp, 'id_pregunta', v_p2, 'puntuacion', 7)
    ),
    '[]'::jsonb
  );
  assert (v_res ->> 'ok')::boolean, 'El segundo envío falló: ' || v_res::text;

  -- 7. El mismo dispositivo ya no puede volver a entrar
  v_res := public.fn_entrar_sesion('ZZTEST', 'dispositivo-0001');
  assert v_res ->> 'codigo' = 'YA_ENVIADA',
         'Un dispositivo que ya envió no debía volver a entrar';

  -- 8. Conteos y reportes
  select contador_participantes into v_num
  from public.sesion s
  join public.grupo g on g.id_grupo = s.id_grupo
  where g.clave = 'ZZTEST';

  assert v_num = 2, 'El contador debía ser 2 y fue ' || v_num;

  select count(*) into v_num
  from public.v_reporte_alumno a
  join public.grupo g on g.id_grupo = a.id_grupo
  where g.clave = 'ZZTEST';

  assert v_num = 2, 'El reporte debía tener dos filas enviadas y tiene ' || v_num;

  select texto_etiquetado into v_texto
  from public.v_comentario_etiquetado
  where codigo = 'ZZTEST_1';

  assert v_texto = 'ZZTEST_1: Muy buena clase',
         'El comentario etiquetado es incorrecto: ' || coalesce(v_texto, 'null');

  raise notice 'SMOKE TEST OK: entrada anónima, consecutivo, envío y reporte funcionan.';
end $$;

rollback;
