import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { getPool, maskError } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');

function loadEnv() {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--env-file');
  if (idx >= 0 && args[idx + 1]) {
    dotenv.config({ path: path.resolve(args[idx + 1]) });
    return;
  }
  if (fs.existsSync(path.join(root, '.env'))) dotenv.config({ path: path.join(root, '.env') });
}

async function runFile(pool, file) {
  const sql = fs.readFileSync(file, 'utf8');
  // Split simple: by semicolon at end of line; good enough for our schema/seed
  const statements = sql
    .split(/;\s*\n/)
    .map((s) => s.trim().replace(/^(\s*--[^\n]*\n)+/gm,'').trim())
    .map((s) => s.replace(/^--.*$/gm,'').trim())
    .filter((s) => s.length > 0);
  for (const st of statements) {
    await pool.query(st);
  }
}

async function migrarAuth(pool) {
  const [cols] = await pool.query(
    `SELECT column_name AS name FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'admin_perfil'`,
  );
  const names = new Set(cols.map((c) => String(c.name).toLowerCase()));
  if (!names.has('email')) {
    await pool.query(`ALTER TABLE admin_perfil ADD COLUMN email varchar(190) NULL`);
    console.log('OK columna admin_perfil.email');
  }
  if (!names.has('password_hash')) {
    await pool.query(`ALTER TABLE admin_perfil ADD COLUMN password_hash varchar(255) NULL`);
    console.log('OK columna admin_perfil.password_hash');
  }
  const [[idx]] = await pool.query(
    `SELECT COUNT(*) AS n FROM information_schema.statistics
     WHERE table_schema = DATABASE() AND table_name = 'admin_perfil' AND index_name = 'uq_admin_email'`,
  );
  if (Number(idx.n) === 0) {
    await pool.query(`ALTER TABLE admin_perfil ADD UNIQUE KEY uq_admin_email (email)`);
    console.log('OK índice admin_perfil.uq_admin_email');
  }
}

async function main() {
  loadEnv();
  const cmd = process.argv[2] || 'apply';
  const pool = getPool();
  const dbDir = path.join(root, 'db');
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('Conexión TiDB: OK (credenciales no mostradas)');
    await pool.query("SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci");
  } catch (e) {
    console.error('Conexión TiDB: FALLÓ -', maskError(e));
    process.exit(1);
  }

  try {
    if (cmd === 'apply' || cmd === 'reset') {
      const files = ['01_tidb_schema.sql', '05_tidb_seed.sql', '06_limpieza_catalogos.sql'];
      for (const f of files) {
        const fp = path.join(dbDir, f);
        if (!fs.existsSync(fp)) throw new Error(`No existe ${f}`);
        console.log(`Aplicando ${f}...`);
        await runFile(pool, fp);
        console.log(`OK ${f}`);
      }
      await migrarAuth(pool);
    } else if (cmd === 'status') {
      const [rows] = await pool.query(
        `SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name`
      );
      console.table(rows);
    } else {
      console.log('Uso: node server/src/migrate.mjs [apply|status] --env-file <ruta>');
    }
  } catch (e) {
    console.error('Error de migración:', maskError(e));
    console.error('No se realizaron cambios destructivos automáticos. Revisa el error y vuelve a intentar.');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
