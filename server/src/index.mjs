import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getPool, maskError, pingWithRetry } from './db.mjs';

const args = process.argv.slice(2);
const idx = args.indexOf('--env-file');
if (idx >= 0 && args[idx + 1]) dotenv.config({ path: path.resolve(args[idx + 1]) });
else if (fs.existsSync('.env')) dotenv.config({ path: '.env' });

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:4200' }));
app.use(express.json({ limit: '1mb' }));

const q = (sql, params = []) => getPool().query(sql, params);
const now = () => new Date();

function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function uuid() { return crypto.randomUUID(); }

async function cerrarVencidas() {
  await q(`UPDATE sesion SET estado='cerrada', cerrada_en=COALESCE(cerrada_en,NOW(6)) WHERE estado='abierta' AND NOW(6) >= fin`);
}

async function formularioSesion(idSesion) {
  const [[ses]] = await q(`SELECT id_grupo, id_cuestionario FROM sesion WHERE id_sesion=?`, [idSesion]);
  if (!ses) return { sesiones: [], preguntas: [] };
  const [sesiones] = await q(
    `SELECT i.id_imparticion, CONCAT(pr.nombre,' ',pr.apellidos) profesor, m.nombre materia
     FROM imparticion i JOIN profesor pr ON pr.id_profesor=i.id_profesor JOIN materia m ON m.id_materia=i.id_materia
     WHERE i.id_grupo=? AND i.activo=1 ORDER BY m.nombre`, [ses.id_grupo]);
  const [preguntas] = await q(
    `SELECT id_pregunta, numero, texto FROM pregunta WHERE id_cuestionario=? ORDER BY numero`, [ses.id_cuestionario]);
  return { sesiones, preguntas };
}

app.get('/api/health', async (_req, res) => {
  const r = await pingWithRetry(1);
  res.status(r.ok ? 200 : 503).json({ ok: r.ok, error: r.ok ? undefined : r.error });
});

// --- RPC equivalentes ---
app.post('/api/rpc/fn_entrar_sesion', async (req, res) => {
  try {
    const clave = String(req.body?.p_clave || '').trim().toUpperCase();
    const huellaRaw = req.body?.p_huella;
    if (!clave) return res.json({ ok: false, codigo: 'SIN_GRUPO', mensaje: 'Escribe la clave de tu grupo.' });
    if (!huellaRaw || String(huellaRaw).trim().length < 8 || String(huellaRaw).trim().length > 128)
      return res.json({ ok: false, codigo: 'DISPOSITIVO_INVALIDO', mensaje: 'No pudimos identificar este dispositivo. Recarga la página.' });
    const huella = md5(String(huellaRaw).trim());
    const [[grupo]] = await q(`SELECT * FROM grupo WHERE clave=? AND activo=1`, [clave]);
    if (!grupo) return res.json({ ok: false, codigo: 'GRUPO_INEXISTENTE', mensaje: 'La clave del grupo no existe.' });
    await cerrarVencidas();
    const [[sesion]] = await q(
      `SELECT * FROM sesion WHERE id_grupo=? AND estado IN ('programada','abierta') AND NOW(6)>=inicio AND NOW(6)<fin ORDER BY inicio DESC LIMIT 1`,
      [grupo.id_grupo]);
    if (!sesion) return res.json({ ok: false, codigo: 'SIN_SESION', mensaje: `No hay una evaluación activa para el grupo ${grupo.clave} en este momento.` });
    if (sesion.estado === 'programada') await q(`UPDATE sesion SET estado='abierta', abierta_en=NOW(6) WHERE id_sesion=? AND estado='programada'`, [sesion.id_sesion]);

    const [[part]] = await q(`SELECT * FROM participacion WHERE id_sesion=? AND huella=?`, [sesion.id_sesion, huella]);
    let token, numero;
    if (part) {
      if (part.enviada_en) return res.json({ ok: false, codigo: 'YA_ENVIADA', mensaje: 'Ya enviaste la evaluación desde este dispositivo.' });
      token = part.token; numero = part.numero;
    } else {
      const conn = await getPool().getConnection();
      try {
        await conn.beginTransaction();
        const [[srow]] = await conn.query(`SELECT contador_participantes FROM sesion WHERE id_sesion=? FOR UPDATE`, [sesion.id_sesion]);
        numero = (srow.contador_participantes || 0) + 1;
        token = uuid();
        await conn.query(`INSERT INTO participacion (id_sesion, numero, huella, token) VALUES (?,?,?,?)`, [sesion.id_sesion, numero, huella, token]);
        await conn.query(`UPDATE sesion SET contador_participantes=? WHERE id_sesion=?`, [numero, sesion.id_sesion]);
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        const [[p2]] = await q(`SELECT * FROM participacion WHERE id_sesion=? AND huella=?`, [sesion.id_sesion, huella]);
        if (p2?.enviada_en) return res.json({ ok: false, codigo: 'YA_ENVIADA', mensaje: 'Ya enviaste la evaluación desde este dispositivo.' });
        if (p2) { token = p2.token; numero = p2.numero; } else throw e;
      } finally { conn.release(); }
    }
    const formulario = await formularioSesion(sesion.id_sesion);
    return res.json({ ok: true, codigo: 'OK', token, numero, participacion: `${grupo.clave}_${numero}`, grupo: grupo.clave, num_alumnos: grupo.num_alumnos, sesion: { id_sesion: sesion.id_sesion, inicio: sesion.inicio, fin: sesion.fin }, formulario });
  } catch (e) { return res.status(500).json({ ok: false, codigo: 'ERROR', mensaje: maskError(e) }); }
});

app.post('/api/rpc/fn_participacion', async (req, res) => {
  try {
    const token = req.body?.p_token;
    const [[part]] = await q(`SELECT * FROM participacion WHERE token=?`, [token]);
    if (!part) return res.json({ ok: false, codigo: 'TOKEN_INVALIDO', mensaje: 'Este enlace ya no es válido. Vuelve a entrar con la clave de tu grupo.' });
    await cerrarVencidas();
    const [[sesion]] = await q(`SELECT * FROM sesion WHERE id_sesion=?`, [part.id_sesion]);
    const [[grupo]] = await q(`SELECT * FROM grupo WHERE id_grupo=?`, [sesion.id_grupo]);
    const abierta = sesion.estado === 'abierta' && new Date() >= new Date(sesion.inicio) && new Date() < new Date(sesion.fin);
    const formulario = await formularioSesion(sesion.id_sesion);
    return res.json({ ok: true, token: part.token, numero: part.numero, participacion: `${grupo.clave}_${part.numero}`, grupo: grupo.clave, num_alumnos: grupo.num_alumnos, enviada: !!part.enviada_en, sesion_abierta: abierta, sesion: { id_sesion: sesion.id_sesion, inicio: sesion.inicio, fin: sesion.fin }, formulario });
  } catch (e) { return res.status(500).json({ ok: false, codigo: 'ERROR', mensaje: maskError(e) }); }
});

app.post('/api/rpc/fn_enviar_encuesta', async (req, res) => {
  const conn = await getPool().getConnection();
  try {
    const token = req.body?.p_token;
    const respuestas = Array.isArray(req.body?.p_respuestas) ? req.body.p_respuestas : [];
    const comentarios = Array.isArray(req.body?.p_comentarios) ? req.body.p_comentarios : [];
    await conn.beginTransaction();
    const [[part]] = await conn.query(`SELECT * FROM participacion WHERE token=? FOR UPDATE`, [token]);
    if (!part) { await conn.rollback(); return res.json({ ok: false, codigo: 'TOKEN_INVALIDO', mensaje: 'Este enlace ya no es válido.' }); }
    if (part.enviada_en) { await conn.rollback(); return res.json({ ok: true, codigo: 'YA_ENVIADA', mensaje: 'Esta evaluación ya fue enviada.', participacion: part.numero }); }
    const [[sesion]] = await conn.query(`SELECT * FROM sesion WHERE id_sesion=?`, [part.id_sesion]);
    const nowd = new Date();
    if (sesion.estado !== 'abierta' || nowd < new Date(sesion.inicio) || nowd >= new Date(sesion.fin)) { await conn.rollback(); return res.json({ ok: false, codigo: 'SESION_CERRADA', mensaje: 'La evaluación ya cerró. No se registraron respuestas.' }); }
    // validaciones básicas
    for (const r of respuestas) { const p = Number(r.puntuacion); if (!Number.isInteger(p) || p < 0 || p > 10) { await conn.rollback(); return res.json({ ok: false, codigo: 'PUNTUACION_INVALIDA', mensaje: 'Cada calificación debe ser un entero entre 0 y 10.' }); } }
    const [[{ preg }]] = await conn.query(`SELECT COUNT(*) preg FROM pregunta WHERE id_cuestionario=?`, [sesion.id_cuestionario]);
    const [[{ imp }]] = await conn.query(`SELECT COUNT(*) imp FROM imparticion WHERE id_grupo=? AND activo=1`, [sesion.id_grupo]);
    const esperadas = Number(preg) * Number(imp);
    if (respuestas.length !== esperadas) { await conn.rollback(); return res.json({ ok: false, codigo: 'RESPUESTAS_INCOMPLETAS', mensaje: 'Debes calificar todas las preguntas de todos los profesores.' }); }

    for (const r of respuestas) {
      await conn.query(`INSERT INTO respuesta (id_participacion,id_imparticion,id_pregunta,puntuacion) VALUES (?,?,?,?)`, [part.id_participacion, r.id_imparticion, r.id_pregunta, r.puntuacion]);
    }
    for (const c of comentarios) {
      const txt = String(c.texto || '').trim();
      if (txt) await conn.query(`INSERT INTO comentario (id_participacion,id_imparticion,texto) VALUES (?,?,?) ON DUPLICATE KEY UPDATE texto=VALUES(texto)`, [part.id_participacion, c.id_imparticion, txt.slice(0,500)]);
    }
    await conn.query(`UPDATE participacion SET enviada_en=NOW(6) WHERE id_participacion=?`, [part.id_participacion]);
    await conn.commit();
    return res.json({ ok: true, codigo: 'ENVIADA', mensaje: 'Evaluación registrada.', participacion: part.numero, respuestas: respuestas.length });
  } catch (e) { await conn.rollback(); return res.status(500).json({ ok: false, codigo: 'ERROR', mensaje: maskError(e) }); }
  finally { conn.release(); }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`API escuchando en http://localhost:${port} (BD no mostrada)`));
