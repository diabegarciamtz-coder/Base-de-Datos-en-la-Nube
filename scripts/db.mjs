/**
 * Aplica las migraciones SQL de /db contra Supabase.
 *
 * Uso:
 *   npm run db:apply     → crea/actualiza el esquema (01..05)
 *   npm run db:reset     → borra todo y vuelve a crear (00..05)
 *   npm run db:test      → ejecuta la prueba de humo (06)
 *   npm run db:status    → cuenta filas de las tablas principales
 *
 * La cadena de conexión se lee de (en este orden):
 *   1. --env-file <ruta>
 *   2. variable de entorno DATABASE_URL
 *   3. .env.local
 *   4. .env
 *
 * Usa la cadena del **Session pooler** de Supabase (IPv4).
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const dbDir = resolve(root, 'db');

function leerEnv(ruta) {
  const datos = {};
  if (!existsSync(ruta)) return datos;
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const texto = linea.trim();
    if (!texto || texto.startsWith('#')) continue;
    const corte = texto.indexOf('=');
    if (corte < 0) continue;
    const clave = texto.slice(0, corte).trim();
    let valor = texto.slice(corte + 1).trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    datos[clave] = valor;
  }
  return datos;
}

function obtenerUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const argumentos = process.argv.slice(2);
  const indice = argumentos.indexOf('--env-file');
  if (indice >= 0 && argumentos[indice + 1]) {
    const datos = leerEnv(resolve(argumentos[indice + 1]));
    if (datos.DATABASE_URL) return datos.DATABASE_URL;
  }

  for (const archivo of ['.env.local', '.env']) {
    const datos = leerEnv(resolve(root, archivo));
    if (datos.DATABASE_URL) return datos.DATABASE_URL;
  }
  return null;
}

const comando = process.argv[2] ?? 'apply';
const url = obtenerUrl();

if (!url) {
  console.error(
    '\nFalta DATABASE_URL.\n\n' +
      'Guarda la cadena fuera de OneDrive, por ejemplo:\n' +
      '  C:\\Users\\TU_USUARIO\\.eval-docente.env\n' +
      'con esta línea:\n' +
      '  DATABASE_URL="postgresql://postgres.TU_REF:TU_PASSWORD@aws-0-TU_REGION.pooler.supabase.com:5432/postgres"\n\n' +
      'Y ejecuta:\n' +
      '  npm run db:apply -- --env-file C:\\Users\\TU_USUARIO\\.eval-docente.env\n\n' +
      'Alternativas: variable de entorno DATABASE_URL o .env.local en la raíz del proyecto.\n' +
      'La cadena se copia de Supabase → Project Settings → Database → Connection string → Session pooler.\n',
  );
  process.exit(1);
}

const cliente = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
});

const archivos = {
  reset: ['00_drop.sql', '01_schema.sql', '02_functions.sql', '03_views.sql', '04_rls.sql', '05_seed.sql'],
  apply: ['01_schema.sql', '02_functions.sql', '03_views.sql', '04_rls.sql', '05_seed.sql'],
  test: ['06_smoke_test.sql'],
};

async function ejecutar(archivo) {
  const ruta = resolve(dbDir, archivo);
  const sql = readFileSync(ruta, 'utf8');
  process.stdout.write(`  → ${archivo} ... `);
  await cliente.query(sql);
  console.log('ok');
}

async function resumen() {
  const { rows } = await cliente.query(`
    select 'admin_perfil' as tabla, count(*)::int as filas from public.admin_perfil
    union all select 'materia', count(*)::int from public.materia
    union all select 'profesor', count(*)::int from public.profesor
    union all select 'grupo', count(*)::int from public.grupo
    union all select 'imparticion', count(*)::int from public.imparticion
    union all select 'cuestionario', count(*)::int from public.cuestionario
    union all select 'pregunta', count(*)::int from public.pregunta
    union all select 'sesion', count(*)::int from public.sesion
    union all select 'participacion', count(*)::int from public.participacion
    order by 1
  `);
  console.table(rows);
}

try {
  await cliente.connect();
  console.log(`\nConectado a ${cliente.host}:${cliente.port}/${cliente.database}\n`);

  if (comando === 'status') {
    await resumen();
  } else {
    const lista = archivos[comando];
    if (!lista) {
      console.error(`Comando desconocido: ${comando}. Usa apply, reset, test o status.`);
      process.exitCode = 1;
    } else {
      for (const archivo of lista) await ejecutar(archivo);
      if (comando !== 'test') await resumen();
      console.log('\nListo.\n');
    }
  }
} catch (error) {
  console.error('\nError:\n', error.message);
  if (error.position) console.error('Posición SQL:', error.position);
  process.exitCode = 1;
} finally {
  await cliente.end().catch(() => {});
}
