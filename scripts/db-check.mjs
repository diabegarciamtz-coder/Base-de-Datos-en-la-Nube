import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const files = [
  '01_schema.sql',
  '02_functions.sql',
  '03_views.sql',
  '04_rls.sql',
  '05_seed.sql',
  '06_smoke_test.sql',
];

await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
`);

for (const file of files) {
  const sql = readFileSync(resolve('db', file), 'utf8');
  process.stdout.write(file + ' ... ');
  await db.exec(sql);
  console.log('ok');
}

const adminId = '11111111-1111-1111-1111-111111111111';
const otroId = '22222222-2222-2222-2222-222222222222';
await db.exec(`
  insert into auth.users (id, email) values
    ('${adminId}', 'admin@test.mx'),
    ('${otroId}', 'otro@test.mx');
  insert into public.admin_perfil (id, nombre) values ('${adminId}', 'Admin');
`);

async function contar(rol, uid, sql) {
  await db.exec('reset role');
  await db.exec(`set role ${rol}`);
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid}', false)`);
  try {
    const { rows } = await db.query(sql);
    return Number(Object.values(rows[0])[0]);
  } finally {
    await db.exec('reset role');
  }
}

// Entrada anónima real con una sesión abierta.
await db.exec(`
  insert into public.sesion (id_grupo, id_cuestionario, inicio, fin, estado)
  select g.id_grupo, c.id_cuestionario, now() - interval '5 minutes', now() + interval '1 hour', 'abierta'
  from public.grupo g, public.cuestionario c
  where g.clave = 'GTI171' and c.nombre = 'Evaluación docente';
`);

const pruebas = [];
pruebas.push(['admin ve materias', await contar('authenticated', adminId, 'select count(*) from public.materia'), 8]);
pruebas.push(['no-admin no ve materias', await contar('authenticated', otroId, 'select count(*) from public.materia'), 0]);
pruebas.push(['admin ve la vista de reportes', await contar('authenticated', adminId, 'select count(*) from public.v_reporte_profesor'), 8]);

let denegado = false;
try {
  await contar('anon', '', 'select count(*) from public.materia');
} catch {
  denegado = true;
}
pruebas.push(['anon no puede leer tablas', denegado, true]);

await db.exec('set role anon');
const entrada = await db.query(`select public.fn_entrar_sesion('gti171', 'navegador-abc-123') as r`);
await db.exec('reset role');
const r = entrada.rows[0].r;
pruebas.push(['anon entra a la sesión', r.ok, true]);
pruebas.push(['consecutivo correcto', r.participacion, 'GTI171_1']);
pruebas.push(['formulario con 8 profesores', r.formulario.sesiones.length, 8]);
pruebas.push(['formulario con 12 preguntas', r.formulario.preguntas.length, 12]);

let fallos = 0;
for (const [nombre, obtenido, esperado] of pruebas) {
  const ok = obtenido === esperado;
  if (!ok) fallos++;
  console.log(`${ok ? 'OK  ' : 'FALLA'} ${nombre} (${obtenido} vs ${esperado})`);
}

console.log(fallos === 0 ? '\nTODO OK' : `\n${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
