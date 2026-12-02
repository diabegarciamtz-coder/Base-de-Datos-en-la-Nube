import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { getPool, maskError, pingWithRetry } from './db.mjs';

const args = process.argv.slice(2);
const idx = args.indexOf('--env-file');
if (idx >= 0 && args[idx + 1]) dotenv.config({ path: path.resolve(args[idx + 1]) });
else if (fs.existsSync('.env')) dotenv.config({ path: '.env' });

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:4200' }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  const r = await pingWithRetry(1);
  res.status(r.ok ? 200 : 503).json({ ok: r.ok, error: r.ok ? undefined : r.error });
});

// TODO: implementar endpoints RPC/CRUD equivalentes a Supabase (fn_entrar_sesion, fn_participacion, fn_enviar_encuesta, catálogos, sesiones, reportes, cuestionarios).
// Esta es la base para la migración: el frontend debe apuntar a /api en vez de supabase-js.

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`API escuchando en http://localhost:${port} (BD no mostrada)`));
