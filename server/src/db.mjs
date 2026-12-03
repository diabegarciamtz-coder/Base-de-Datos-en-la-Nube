import mysql from 'mysql2/promise';

function env(name) {
  const v = process.env[name];
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

export function getDbConfig() {
  const host = env('TIDB_HOST') || env('MYSQL_HOST');
  const port = Number(env('TIDB_PORT') || env('MYSQL_PORT') || '4000');
  const user = env('TIDB_USER') || env('MYSQL_USER');
  const password = env('TIDB_PASSWORD') || env('MYSQL_PASSWORD');
  const database = env('TIDB_DATABASE') || env('MYSQL_DATABASE');
  const sslEnabled = (env('TIDB_SSL') || env('TIDB_TLS') || 'true').toLowerCase() !== 'false';

  const missing = [];
  if (!host) missing.push('TIDB_HOST');
  if (!user) missing.push('TIDB_USER');
  if (!password) missing.push('TIDB_PASSWORD');
  if (!database) missing.push('TIDB_DATABASE');
  if (missing.length) {
    const err = new Error(`Faltan variables de entorno: ${missing.join(', ')}`);
    err.code = 'ENV_MISSING';
    throw err;
  }

  return {
    host,
    port,
    user,
    password,
    database,
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    enableKeepAlive: true,
    connectTimeout: 20000,
    ssl: sslEnabled ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  };
}

let pool;
export function getPool() {
  if (!pool) pool = mysql.createPool(getDbConfig());
  return pool;
}

export async function pingWithRetry(retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const p = getPool();
      const conn = await p.getConnection();
      await conn.ping();
      conn.release();
      return { ok: true };
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  return { ok: false, error: maskError(lastErr) };
}

export function maskError(e) {
  const msg = e && e.message ? String(e.message) : 'Error desconocido';
  // Enmascara cualquier cosa que parezca credencial/host completo en mensajes propios
  return msg.replace(/password=[^;\s]+/gi, 'password=***').replace(/:\/\/[^@]+@/g, '://***@');
}
