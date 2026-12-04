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
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:4200', credentials: true }));
app.use(express.json({ limit: '1mb' }));

const q = (sql, params = []) => getPool().query(sql, params);
const pool = () => getPool();

// Perfil "sistema" para las referencias de auditoría (no inicia sesión).
const ADMIN_SISTEMA_ID = '00000000-0000-0000-0000-000000000001';
const AUTH_SECRET = process.env.AUTH_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function uuid() { return crypto.randomUUID(); }
const ah = (fn) => (req, res) => fn(req, res).catch((e) => {
  if (e && e.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Ya existe un registro con ese valor. Revisa los datos duplicados.' });
  }
  res.status(500).json({ message: maskError(e) });
});

function scrypt(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt);
  return `scrypt$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [alg, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await scrypt(password, salt);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function sign(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (p.exp && Date.now() > p.exp) return null;
    return p;
  } catch {
    return null;
  }
}

async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const payload = verify(token);
    if (!payload?.sub) return res.status(401).json({ message: 'No autorizado.' });
    const [[admin]] = await q(
      `SELECT id, email, nombre, activo FROM admin_perfil WHERE id=? AND activo=1`,
      [payload.sub],
    );
    if (!admin) return res.status(401).json({ message: 'No autorizado.' });
    req.admin = { ...admin, activo: !!admin.activo };
    next();
  } catch (e) {
    next(e);
  }
}

async function asegurarAdminSistema() {
  await q(
    `INSERT INTO admin_perfil (id, nombre, activo) VALUES (?,?,1)
     ON DUPLICATE KEY UPDATE activo=1`,
    [ADMIN_SISTEMA_ID, 'Panel administrativo'],
  );

  const email = String(process.env.ADMIN_EMAIL || 'admin@local.test').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'admin1234');
  const nombre = String(process.env.ADMIN_NAME || 'Administrador').trim() || 'Administrador';
  const passwordHash = await hashPassword(password);

  const [[existente]] = await q(`SELECT id FROM admin_perfil WHERE email=?`, [email]);
  if (existente) {
    await q(`UPDATE admin_perfil SET nombre=?, password_hash=?, activo=1 WHERE id=?`, [
      nombre,
      passwordHash,
      existente.id,
    ]);
  } else {
    await q(
      `INSERT INTO admin_perfil (id, email, password_hash, nombre, activo) VALUES (?,?,?,?,1)`,
      [uuid(), email, passwordHash, nombre],
    );
  }
}

async function cerrarVencidas() {
  await q(`UPDATE sesion SET estado='cerrada', cerrada_en=COALESCE(cerrada_en,NOW(6)) WHERE estado='abierta' AND NOW(6) >= fin`);
}
// Margen para que un alumno que ya empezó pueda terminar y enviar aunque la ventana haya cerrado.
const GRACIA_CIERRE_MIN = 30;
// La comparación de horas se hace siempre con NOW(6) de la base para no depender del reloj del equipo.
const SQL_ABIERTA = `(NOW(6) >= inicio AND NOW(6) < DATE_ADD(LEAST(fin, COALESCE(cerrada_en, fin)), INTERVAL ${GRACIA_CIERRE_MIN} MINUTE))`;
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

// --- Autenticación del panel administrativo ---
const intentosLogin = new Map();
const LOGIN_MAX_INTENTOS = 10;
const LOGIN_VENTANA_MS = 15 * 60 * 1000;

function loginBloqueado(ip) {
  const actual = intentosLogin.get(ip);
  if (!actual) return false;
  if (Date.now() - actual.desde > LOGIN_VENTANA_MS) {
    intentosLogin.delete(ip);
    return false;
  }
  return actual.n >= LOGIN_MAX_INTENTOS;
}

function registrarFalloLogin(ip) {
  const actual = intentosLogin.get(ip);
  if (!actual || Date.now() - actual.desde > LOGIN_VENTANA_MS) {
    intentosLogin.set(ip, { n: 1, desde: Date.now() });
  } else {
    actual.n += 1;
  }
}

app.post('/api/auth/login', ah(async (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'desconocida';
  if (loginBloqueado(ip)) {
    return res.status(429).json({ message: 'Demasiados intentos. Espera unos minutos.' });
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) {
    return res.status(400).json({ message: 'Escribe tu correo y contraseña.' });
  }

  const [[admin]] = await q(
    `SELECT id, email, password_hash, nombre, activo FROM admin_perfil WHERE email=?`,
    [email],
  );
  const valido =
    admin &&
    admin.activo &&
    admin.password_hash &&
    (await verifyPassword(password, admin.password_hash));

  if (!valido) {
    registrarFalloLogin(ip);
    return res.status(401).json({ message: 'Correo o contraseña incorrectos.' });
  }

  intentosLogin.delete(ip);
  const token = sign({
    sub: admin.id,
    email: admin.email,
    nombre: admin.nombre,
    exp: Date.now() + TOKEN_TTL_MS,
  });
  res.json({
    token,
    usuario: { id: admin.id, email: admin.email, nombre: admin.nombre, activo: true },
  });
}));

app.get('/api/auth/me', auth, (req, res) => {
  res.json({
    id: req.admin.id,
    email: req.admin.email,
    nombre: req.admin.nombre,
    activo: true,
  });
});

app.post('/api/auth/logout', (_req, res) => res.json({ ok: true }));

// --- RPC evaluacion anonima ---
app.post('/api/rpc/fn_entrar_sesion', ah(async (req, res) => {
  const clave = String(req.body?.p_clave || '').trim().toUpperCase();
  const huellaRaw = req.body?.p_huella;
  if (!clave) return res.json({ ok: false, codigo: 'SIN_GRUPO', mensaje: 'Escribe la clave de tu grupo.' });
  if (!huellaRaw || String(huellaRaw).trim().length < 8 || String(huellaRaw).trim().length > 128)
    return res.json({ ok: false, codigo: 'DISPOSITIVO_INVALIDO', mensaje: 'No pudimos identificar este dispositivo. Recarga la página.' });
  const huella = md5(String(huellaRaw).trim());
  const [[grupo]] = await q(`SELECT * FROM grupo WHERE clave=? AND activo=1`, [clave]);
  if (!grupo) return res.json({ ok: false, codigo: 'GRUPO_INEXISTENTE', mensaje: 'La clave del grupo no existe.' });
  await cerrarVencidas();
  let [[sesion]] = await q(
    `SELECT * FROM sesion WHERE id_grupo=? AND estado IN ('programada','abierta') AND NOW(6)>=inicio AND NOW(6)<fin ORDER BY inicio DESC LIMIT 1`,
    [grupo.id_grupo]);
  if (!sesion) {
    // Quien ya había empezado puede volver a entrar mientras dure el margen de cierre,
    // aunque la ventana se haya cerrado, para no perder el avance.
    const [[previa]] = await q(
      `SELECT p.id_participacion, p.token, p.numero, p.enviada_en,
              s.id_sesion, s.id_grupo, s.id_cuestionario, s.estado, s.inicio, s.fin, s.cerrada_en, s.contador_participantes,
              (${SQL_ABIERTA}) AS abierta_gracia
       FROM participacion p JOIN sesion s ON s.id_sesion=p.id_sesion
       WHERE s.id_grupo=? AND p.huella=? AND p.enviada_en IS NULL
       ORDER BY s.inicio DESC LIMIT 1`, [grupo.id_grupo, huella]);
    if (previa && !!previa.abierta_gracia) {
      const formularioPrevio = await formularioSesion(previa.id_sesion);
      return res.json({ ok: true, codigo: 'OK', token: previa.token, numero: previa.numero,
        participacion: `${grupo.clave}_${previa.numero}`, grupo: grupo.clave, num_alumnos: grupo.num_alumnos,
        sesion: { id_sesion: previa.id_sesion, inicio: previa.inicio, fin: previa.fin }, formulario: formularioPrevio });
    }
    return res.json({ ok: false, codigo: 'SIN_SESION', mensaje: `No hay una evaluación activa para el grupo ${grupo.clave} en este momento.` });
  }
  if (sesion.estado === 'programada') await q(`UPDATE sesion SET estado='abierta', abierta_en=NOW(6) WHERE id_sesion=? AND estado='programada'`, [sesion.id_sesion]);

  const [[part]] = await q(`SELECT * FROM participacion WHERE id_sesion=? AND huella=?`, [sesion.id_sesion, huella]);
  let token, numero;
  if (part) {
    if (part.enviada_en) return res.json({ ok: false, codigo: 'YA_ENVIADA', mensaje: 'Ya enviaste la evaluación desde este dispositivo.' });
    token = part.token; numero = part.numero;
  } else {
    const conn = await pool().getConnection();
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
}));

app.post('/api/rpc/fn_participacion', ah(async (req, res) => {
  const token = req.body?.p_token;
  const [[part]] = await q(`SELECT * FROM participacion WHERE token=?`, [token]);
  if (!part) return res.json({ ok: false, codigo: 'TOKEN_INVALIDO', mensaje: 'Este enlace ya no es válido. Vuelve a entrar con la clave de tu grupo.' });
  await cerrarVencidas();
  const [[sesion]] = await q(`SELECT *, (${SQL_ABIERTA}) AS abierta_gracia FROM sesion WHERE id_sesion=?`, [part.id_sesion]);
  const [[grupo]] = await q(`SELECT * FROM grupo WHERE id_grupo=?`, [sesion.id_grupo]);
  const abierta = !!sesion.abierta_gracia;
  const formulario = await formularioSesion(sesion.id_sesion);
  return res.json({ ok: true, token: part.token, numero: part.numero, participacion: `${grupo.clave}_${part.numero}`, grupo: grupo.clave, num_alumnos: grupo.num_alumnos, enviada: !!part.enviada_en, sesion_abierta: abierta, sesion: { id_sesion: sesion.id_sesion, inicio: sesion.inicio, fin: sesion.fin }, formulario });
}));

app.post('/api/rpc/fn_enviar_encuesta', ah(async (req, res) => {
  const conn = await pool().getConnection();
  try {
    const token = req.body?.p_token;
    const respuestas = Array.isArray(req.body?.p_respuestas) ? req.body.p_respuestas : [];
    const comentarios = Array.isArray(req.body?.p_comentarios) ? req.body.p_comentarios : [];
    await conn.beginTransaction();
    const [[part]] = await conn.query(`SELECT * FROM participacion WHERE token=? FOR UPDATE`, [token]);
    if (!part) { await conn.rollback(); return res.json({ ok: false, codigo: 'TOKEN_INVALIDO', mensaje: 'Este enlace ya no es válido.' }); }
    if (part.enviada_en) { await conn.rollback(); return res.json({ ok: true, codigo: 'YA_ENVIADA', mensaje: 'Esta evaluación ya fue enviada.', participacion: part.numero }); }
    const [[sesion]] = await conn.query(`SELECT *, (${SQL_ABIERTA}) AS abierta_gracia FROM sesion WHERE id_sesion=?`, [part.id_sesion]);
    if (!sesion.abierta_gracia) { await conn.rollback(); return res.json({ ok: false, codigo: 'SESION_CERRADA', mensaje: 'La evaluación ya cerró. No se registraron respuestas.' }); }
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
      if (txt) await conn.query(`INSERT INTO comentario (id_participacion,id_imparticion,texto) VALUES (?,?,?) ON DUPLICATE KEY UPDATE texto=VALUES(texto)`, [part.id_participacion, c.id_imparticion, txt.slice(0, 500)]);
    }
    await conn.query(`UPDATE participacion SET enviada_en=NOW(6) WHERE id_participacion=?`, [part.id_participacion]);
    await conn.commit();
    return res.json({ ok: true, codigo: 'ENVIADA', mensaje: 'Evaluación registrada.', participacion: part.numero, respuestas: respuestas.length });
  } catch (e) { await conn.rollback(); return res.status(500).json({ ok: false, codigo: 'ERROR', mensaje: maskError(e) }); }
  finally { conn.release(); }
}));

// --- Catalogos (admin) ---
function crud(table, idCol, fields) {
  return {
    list: ah(async (req, res) => {
      const inc = req.query.incluirInactivas !== 'false';
      const where = inc ? '' : 'WHERE activo=1';
      const order = fields.includes('apellidos') ? 'ORDER BY apellidos, nombre' : fields.includes('clave') ? 'ORDER BY clave' : 'ORDER BY nombre';
      const [rows] = await q(`SELECT * FROM ${table} ${where} ${order}`);
      res.json(rows);
    }),
    save: ah(async (req, res) => {
      const b = req.body || {};
      const id = b[idCol];
      const data = {};
      for (const f of fields) if (b[f] !== undefined) data[f] = typeof b[f] === 'string' ? b[f].trim() : b[f];
      if (data.clave) data.clave = data.clave.toUpperCase();
      if (id) {
        const sets = Object.keys(data).map(k => `\`${k}\`=?`).join(',');
        await q(`UPDATE ${table} SET ${sets} WHERE ${idCol}=?`, [...Object.values(data), id]);
        const [[row]] = await q(`SELECT * FROM ${table} WHERE ${idCol}=?`, [id]);
        return res.json(row);
      } else {
        const keys = Object.keys(data); const vals = Object.values(data);
        const [r] = await q(`INSERT INTO ${table} (${keys.map(k=>`\`${k}\``).join(',')}) VALUES (${keys.map(()=>'?').join(',')})`, vals);
        const [[row]] = await q(`SELECT * FROM ${table} WHERE ${idCol}=?`, [r.insertId]);
        return res.json(row);
      }
    }),
    toggle: ah(async (req, res) => {
      const id = Number(req.params.id); const activo = req.body?.activo ? 1 : 0;
      await q(`UPDATE ${table} SET activo=? WHERE ${idCol}=?`, [activo, id]);
      res.json({ ok: true });
    }),
  };
}

const mat = crud('materia','id_materia',['nombre','activo']);
const prof = crud('profesor','id_profesor',['nombre','apellidos','activo']);
const grp = crud('grupo','id_grupo',['clave','num_alumnos','activo']);
app.get('/api/catalogos/materias', auth, mat.list);
app.post('/api/catalogos/materias', auth, mat.save);
app.patch('/api/catalogos/materias/:id/activo', auth, mat.toggle);
app.get('/api/catalogos/profesores', auth, prof.list);
app.post('/api/catalogos/profesores', auth, prof.save);
app.patch('/api/catalogos/profesores/:id/activo', auth, prof.toggle);
app.get('/api/catalogos/grupos', auth, grp.list);
app.post('/api/catalogos/grupos', auth, grp.save);
app.patch('/api/catalogos/grupos/:id/activo', auth, grp.toggle);

app.get('/api/catalogos/imparticiones', auth, ah(async (_req, res) => {
  const [rows] = await q(
    `SELECT i.id_imparticion,i.id_grupo,i.id_profesor,i.id_materia,i.activo,g.clave grupo,
            CONCAT(p.nombre,' ',p.apellidos) profesor,m.nombre materia
     FROM imparticion i JOIN grupo g ON g.id_grupo=i.id_grupo
     JOIN profesor p ON p.id_profesor=i.id_profesor JOIN materia m ON m.id_materia=i.id_materia
     ORDER BY i.id_imparticion`);
  res.json(rows);
}));
app.post('/api/catalogos/imparticiones', auth, ah(async (req, res) => {
  const b=req.body||{};
  const [r]=await q(`INSERT INTO imparticion (id_grupo,id_profesor,id_materia,activo) VALUES (?,?,?,1)`, [b.id_grupo,b.id_profesor,b.id_materia]);
  const [[row]]=await q(`SELECT * FROM imparticion WHERE id_imparticion=?`, [r.insertId]);
  res.json(row);
}));
app.patch('/api/catalogos/imparticiones/:id/activo', auth, ah(async (req, res) => {
  await q(`UPDATE imparticion SET activo=? WHERE id_imparticion=?`, [req.body?.activo?1:0, Number(req.params.id)]);
  res.json({ok:true});
}));
app.put('/api/catalogos/imparticiones/:id', auth, ah(async (req, res) => {
  const b=req.body||{}; const id=Number(req.params.id);
  await q(`UPDATE imparticion SET id_grupo=?,id_profesor=?,id_materia=?,activo=1 WHERE id_imparticion=?`, [b.id_grupo,b.id_profesor,b.id_materia,id]);
  const [[row]]=await q(`SELECT * FROM imparticion WHERE id_imparticion=?`, [id]);
  res.json(row);
}));
app.delete('/api/catalogos/imparticiones/:id', auth, ah(async (req, res) => {
  await q(`DELETE FROM imparticion WHERE id_imparticion=?`, [Number(req.params.id)]);
  res.json({ok:true});
}));
app.get('/api/catalogos/imparticiones/existe', auth, ah(async (req, res) => {
  const {id_grupo,id_profesor,id_materia}=req.query;
  const [rows]=await q(`SELECT id_imparticion FROM imparticion WHERE id_grupo=? AND id_profesor=? AND id_materia=? LIMIT 1`, [id_grupo,id_profesor,id_materia]);
  res.json({existe: rows.length>0});
}));
app.get('/api/catalogos/imparticiones/:id/tiene-respuestas', auth, ah(async (req, res) => {
  const [rows]=await q(`SELECT 1 FROM respuesta WHERE id_imparticion=? LIMIT 1`, [Number(req.params.id)]);
  res.json({tiene: rows.length>0});
}));

// --- Sesiones ---
app.get('/api/sesiones', auth, ah(async (_req, res) => {
  await cerrarVencidas();
  const [rows]=await q(`SELECT s.id_sesion,s.id_grupo,g.clave grupo,g.num_alumnos,s.id_cuestionario,c.nombre cuestionario,
    s.inicio,s.fin,DATE(s.inicio) fecha,s.estado,s.contador_participantes,
    (SELECT COUNT(*) FROM participacion p WHERE p.id_sesion=s.id_sesion AND p.enviada_en IS NOT NULL) enviadas,
    s.abierta_en,s.cerrada_en
    FROM sesion s JOIN grupo g ON g.id_grupo=s.id_grupo JOIN cuestionario c ON c.id_cuestionario=s.id_cuestionario
    ORDER BY s.inicio DESC`);
  res.json(rows);
}));
app.get('/api/sesiones/:id', auth, ah(async (req, res) => {
  await cerrarVencidas();
  const [rows]=await q(`SELECT s.id_sesion,s.id_grupo,g.clave grupo,g.num_alumnos,s.id_cuestionario,c.nombre cuestionario,
    s.inicio,s.fin,DATE(s.inicio) fecha,s.estado,s.contador_participantes,
    (SELECT COUNT(*) FROM participacion p WHERE p.id_sesion=s.id_sesion AND p.enviada_en IS NOT NULL) enviadas,
    s.abierta_en,s.cerrada_en
    FROM sesion s JOIN grupo g ON g.id_grupo=s.id_grupo JOIN cuestionario c ON c.id_cuestionario=s.id_cuestionario
    WHERE s.id_sesion=?`, [Number(req.params.id)]);
  res.json(rows[0]||null);
}));
app.get('/api/sesiones/:id/participaciones', auth, ah(async (req, res) => {
  const [rows]=await q(`SELECT p.id_participacion,p.id_sesion,s.id_grupo,g.clave grupo,p.numero,
    CONCAT(g.clave,'_',p.numero) codigo,p.creada_en,p.enviada_en,(p.enviada_en IS NOT NULL) enviada
    FROM participacion p JOIN sesion s ON s.id_sesion=p.id_sesion JOIN grupo g ON g.id_grupo=s.id_grupo
    WHERE p.id_sesion=? ORDER BY p.numero`, [Number(req.params.id)]);
  res.json(rows.map(r=>({...r,enviada:!!r.enviada})));
}));
app.get('/api/sesiones/:id/eventos', auth, ah(async (req, res) => {
  const [rows]=await q(`SELECT id_evento,id_sesion,accion,fecha,id_admin FROM sesion_evento WHERE id_sesion=? ORDER BY fecha`, [Number(req.params.id)]);
  res.json(rows);
}));
app.post('/api/sesiones', auth, ah(async (req, res) => {
  const b=req.body||{};
  const [r]=await q(`INSERT INTO sesion (id_grupo,id_cuestionario,inicio,fin,estado,creada_por) VALUES (?,?,?,?, 'programada',?)`,
    [b.id_grupo,b.id_cuestionario,b.inicio,b.fin,req.admin.id]);
  await q(`INSERT INTO sesion_evento (id_sesion,accion,id_admin) VALUES (?,'creada',?)`, [r.insertId, req.admin.id]);
  res.json({id_sesion:r.insertId});
}));
app.post('/api/sesiones/:id/abrir', auth, ah(async (req, res) => {
  const id=Number(req.params.id);
  const [[ses]] = await q(`SELECT estado, GREATEST(TIMESTAMPDIFF(MINUTE, inicio, fin), 60) dur FROM sesion WHERE id_sesion=?`, [id]);
  if (!ses) return res.status(404).json({ message: 'La sesión no existe.' });
  const duracion = Number(ses.dur) || 120;
  // Si la ventana ya venció (o la sesión estaba cerrada), se abre con una ventana nueva.
  const [resultado] = await q(
    `UPDATE sesion SET estado='abierta', abierta_en=NOW(6), cerrada_en=NULL, abierta_por=?,
       inicio=IF(NOW(6)>=fin, NOW(6), LEAST(inicio, NOW(6))),
       fin=IF(NOW(6)>=fin, DATE_ADD(NOW(6), INTERVAL ? MINUTE), fin)
     WHERE id_sesion=?`, [req.admin.id, duracion, id]);
  if (!resultado.affectedRows) return res.status(409).json({ message: 'No fue posible abrir la sesión.' });
  await q(`INSERT INTO sesion_evento (id_sesion,accion,id_admin) VALUES (?,'abierta',?)`, [id, req.admin.id]);
  res.json({ok:true});
}));
app.post('/api/sesiones/:id/cerrar', auth, ah(async (req, res) => {
  const id=Number(req.params.id);
  await q(`UPDATE sesion SET estado='cerrada', cerrada_en=NOW(6), cerrada_por=? WHERE id_sesion=?`, [req.admin.id,id]);
  await q(`INSERT INTO sesion_evento (id_sesion,accion,id_admin) VALUES (?,'cerrada',?)`, [id, req.admin.id]);
  res.json({ok:true});
}));

// --- Cuestionarios (con versionado básico) ---
async function getCuestionarioFull(id) {
  const [[c]] = await q(`SELECT * FROM cuestionario WHERE id_cuestionario=?`, [id]);
  if (!c) return null;
  const [preguntas] = await q(`SELECT id_pregunta,id_cuestionario,numero,texto FROM pregunta WHERE id_cuestionario=? ORDER BY numero`, [id]);
  return { ...c, preguntas };
}
app.get('/api/cuestionarios', auth, ah(async (req, res) => {
  const estado = req.query.estado;
  let sql = `SELECT * FROM cuestionario`; const params=[];
  if (estado) { sql += ` WHERE estado=?`; params.push(estado); }
  sql += ` ORDER BY nombre, version DESC`;
  const [rows]=await q(sql, params);
  for (const c of rows) {
    const [pregs]=await q(`SELECT id_pregunta,id_cuestionario,numero,texto FROM pregunta WHERE id_cuestionario=? ORDER BY numero`, [c.id_cuestionario]);
    c.preguntas = pregs;
  }
  res.json(rows);
}));
app.get('/api/cuestionarios/activo', ah(async (_req, res) => {
  const [[c]] = await q(`SELECT * FROM cuestionario WHERE estado='activo' ORDER BY version DESC LIMIT 1`);
  if (!c) return res.json(null);
  const [preguntas]=await q(`SELECT id_pregunta,id_cuestionario,numero,texto FROM pregunta WHERE id_cuestionario=? ORDER BY numero`, [c.id_cuestionario]);
  res.json({ ...c, preguntas });
}));
app.get('/api/cuestionarios/:id', auth, ah(async (req, res) => {
  const c = await getCuestionarioFull(Number(req.params.id));
  if (!c) return res.status(404).json({message:'No encontrado'});
  res.json(c);
}));
app.post('/api/cuestionarios', auth, ah(async (req, res) => {
  const b=req.body||{}; const conn=await pool().getConnection();
  try {
    await conn.beginTransaction();
    const [r]=await conn.query(`INSERT INTO cuestionario (nombre,version,estado) VALUES (?,?,?)`, [String(b.nombre||'').trim(), Number(b.version||1), b.estado||'borrador']);
    const id=r.insertId;
    const preguntas = Array.isArray(b.preguntas)?b.preguntas:[];
    for(let i=0;i<preguntas.length;i++){
      await conn.query(`INSERT INTO pregunta (id_cuestionario,numero,texto) VALUES (?,?,?)`, [id, i+1, String(preguntas[i].texto||'').trim()]);
    }
    await conn.commit();
    res.json(await getCuestionarioFull(id));
  } catch(e){ await conn.rollback(); throw e; } finally { conn.release(); }
}));
app.put('/api/cuestionarios/:id', auth, ah(async (req, res) => {
  const id=Number(req.params.id); const b=req.body||{}; const conn=await pool().getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`UPDATE cuestionario SET nombre=?, version=?, estado=? WHERE id_cuestionario=?`, [String(b.nombre||'').trim(), Number(b.version||1), b.estado||'borrador', id]);
    await conn.query(`DELETE FROM pregunta WHERE id_cuestionario=?`, [id]);
    const preguntas = Array.isArray(b.preguntas)?b.preguntas:[];
    for(let i=0;i<preguntas.length;i++){
      await conn.query(`INSERT INTO pregunta (id_cuestionario,numero,texto) VALUES (?,?,?)`, [id, i+1, String(preguntas[i].texto||'').trim()]);
    }
    await conn.commit();
    res.json(await getCuestionarioFull(id));
  } catch(e){ await conn.rollback(); throw e; } finally { conn.release(); }
}));
app.patch('/api/cuestionarios/:id/estado', auth, ah(async (req, res) => {
  const id=Number(req.params.id); const estado=req.body?.estado;
  if (estado === 'activo') {
    await q(`UPDATE cuestionario SET estado='archivado' WHERE estado='activo' AND id_cuestionario<>?`, [id]);
  }
  await q(`UPDATE cuestionario SET estado=? WHERE id_cuestionario=?`, [estado, id]);
  res.json({ok:true});
}));

// --- Reportes ---
app.get('/api/reportes/profesores', auth, ah(async (_req, res) => {
  const [rows]=await q(`SELECT DISTINCT pr.id_profesor, CONCAT(pr.nombre,' ',pr.apellidos) profesor
    FROM imparticion i JOIN profesor pr ON pr.id_profesor=i.id_profesor ORDER BY profesor`);
  res.json(rows);
}));
app.get('/api/reportes/sesiones', auth, ah(async (req, res) => {
  const idProfesor = Number(req.query.idProfesor);
  if (!Number.isInteger(idProfesor) || idProfesor < 1) {
    return res.status(400).json({ message: 'Selecciona un profesor para consultar sus sesiones.' });
  }
  const [rows]=await q(`SELECT DISTINCT s.id_sesion, s.id_grupo, g.clave grupo, m.nombre materia, DATE(s.inicio) fecha, s.inicio
    FROM sesion s
    JOIN grupo g ON g.id_grupo=s.id_grupo
    JOIN imparticion i ON i.id_grupo=s.id_grupo AND i.id_profesor=?
    JOIN materia m ON m.id_materia=i.id_materia
    ORDER BY s.inicio DESC`, [idProfesor]);
  // dedupe by sesion
  const map=new Map();
  for(const r of rows) if(!map.has(r.id_sesion)) map.set(r.id_sesion,{id_sesion:r.id_sesion,id_grupo:r.id_grupo,grupo:r.grupo,materia:r.materia,fecha:r.fecha});
  res.json([...map.values()]);
}));
app.post('/api/reportes/generar', auth, ah(async (req, res) => {
  const { idProfesor, idGrupo, idSesion, idCuestionario } = req.body || {};
  const params = [idProfesor];
  let where = `WHERE i.id_profesor=?`;
  if (idGrupo) { where += ` AND s.id_grupo=?`; params.push(idGrupo); }
  if (idSesion) { where += ` AND s.id_sesion=?`; params.push(idSesion); }
  if (idCuestionario) { where += ` AND s.id_cuestionario=?`; params.push(idCuestionario); }
  const [secciones] = await q(
    `SELECT s.id_sesion,s.id_grupo,g.clave grupo,g.num_alumnos,s.id_cuestionario,i.id_imparticion,
            pr.id_profesor, CONCAT(pr.nombre,' ',pr.apellidos) profesor,m.id_materia,m.nombre materia,
            DATE(s.inicio) fecha,s.inicio,s.fin,
            COUNT(DISTINCT p.id_participacion) encuestas,
            (SELECT AVG(r2.puntuacion) FROM respuesta r2 JOIN participacion p2 ON p2.id_participacion=r2.id_participacion
             WHERE r2.id_imparticion=i.id_imparticion AND p2.id_sesion=s.id_sesion AND p2.enviada_en IS NOT NULL) promedio_general
     FROM sesion s
     JOIN grupo g ON g.id_grupo=s.id_grupo
     JOIN imparticion i ON i.id_grupo=s.id_grupo
     JOIN profesor pr ON pr.id_profesor=i.id_profesor
     JOIN materia m ON m.id_materia=i.id_materia
     LEFT JOIN participacion p ON p.id_sesion=s.id_sesion AND p.enviada_en IS NOT NULL
     ${where}
     GROUP BY s.id_sesion,s.id_grupo,g.clave,g.num_alumnos,s.id_cuestionario,i.id_imparticion,pr.id_profesor,pr.nombre,pr.apellidos,m.id_materia,m.nombre,s.inicio,s.fin
     ORDER BY s.inicio DESC`, params);
  if (secciones.length === 0) return res.json({ id_profesor:idProfesor, profesor:'', secciones:[], totalEncuestas:0, promedioGeneral:null });

  const sesIds = [...new Set(secciones.map(s=>s.id_sesion))];
  const impIds = [...new Set(secciones.map(s=>s.id_imparticion))];
  const inSes = sesIds.map(()=>'?').join(',');
  const inImp = impIds.map(()=>'?').join(',');
  // alumnos/puntajes
  const [respRows] = await q(
    `SELECT p.id_participacion, CONCAT(g.clave,'_',p.numero) codigo, r.id_imparticion, p.id_sesion, prg.id_pregunta, prg.numero, r.puntuacion,
            cmt.texto comentario
     FROM respuesta r
     JOIN participacion p ON p.id_participacion=r.id_participacion
     JOIN sesion s ON s.id_sesion=p.id_sesion
     JOIN grupo g ON g.id_grupo=s.id_grupo
     JOIN pregunta prg ON prg.id_pregunta=r.id_pregunta
     LEFT JOIN comentario cmt ON cmt.id_participacion=p.id_participacion AND cmt.id_imparticion=r.id_imparticion
     WHERE p.id_sesion IN (${inSes}) AND r.id_imparticion IN (${inImp}) AND p.enviada_en IS NOT NULL
     ORDER BY p.numero, prg.numero`, [...sesIds, ...impIds]);
  // preguntas promedio
  const [pregRows] = await q(
    `SELECT p2.id_sesion, s.id_grupo, r.id_imparticion, prg.numero, AVG(r.puntuacion) promedio, COUNT(*) respuestas
     FROM respuesta r JOIN participacion p2 ON p2.id_participacion=r.id_participacion
     JOIN sesion s ON s.id_sesion=p2.id_sesion JOIN pregunta prg ON prg.id_pregunta=r.id_pregunta
     WHERE p2.id_sesion IN (${inSes}) AND r.id_imparticion IN (${inImp}) AND p2.enviada_en IS NOT NULL
     GROUP BY p2.id_sesion,s.id_grupo,r.id_imparticion,prg.numero ORDER BY prg.numero`, [...sesIds, ...impIds]);
  // comentarios
  const [comRows] = await q(
    `SELECT c.id_comentario, p.id_sesion, s.id_grupo, c.id_imparticion, i.id_profesor, i.id_materia,
            CONCAT(g.clave,'_',p.numero) codigo, c.texto
     FROM comentario c JOIN participacion p ON p.id_participacion=c.id_participacion
     JOIN sesion s ON s.id_sesion=p.id_sesion JOIN grupo g ON g.id_grupo=s.id_grupo
     JOIN imparticion i ON i.id_imparticion=c.id_imparticion
     WHERE p.id_sesion IN (${inSes}) AND c.id_imparticion IN (${inImp}) AND p.enviada_en IS NOT NULL
     ORDER BY c.id_comentario`, [...sesIds, ...impIds]);

  // build alumnos por sesion+imparticion
  const alumnosMap = new Map();
  for (const r of respRows) {
    const k = `${r.id_sesion}|${r.id_imparticion}|${r.id_participacion}`;
    if (!alumnosMap.has(k)) alumnosMap.set(k, { id_participacion:r.id_participacion, codigo:r.codigo, puntajes:{}, comentario:r.comentario||null, id_sesion:r.id_sesion, id_grupo:0, id_imparticion:r.id_imparticion, id_profesor:idProfesor, id_materia:0, _sum:0, _n:0 });
    const a = alumnosMap.get(k);
    a.puntajes[String(r.numero)] = Number(r.puntuacion);
    a._sum += Number(r.puntuacion); a._n += 1;
    if (r.comentario) a.comentario = r.comentario;
  }
  const alumnos = [...alumnosMap.values()].map(a=>({ ...a, promedio: a._n? +(a._sum/a._n).toFixed(2):0, _sum:undefined, _n:undefined }));

  const seccionesOut = secciones.map(sec => {
    const als = alumnos.filter(a=>a.id_sesion===sec.id_sesion && a.id_imparticion===sec.id_imparticion).map(a=>{ const { _sum,_n,...rest }=a; return { ...rest, id_grupo:sec.id_grupo, id_materia:sec.id_materia }; });
    const pregs = pregRows.filter(p=>p.id_sesion===sec.id_sesion && p.id_imparticion===sec.id_imparticion).map(p=>({ ...p, promedio:Number(p.promedio) }));
    const coms = comRows.filter(c=>c.id_sesion===sec.id_sesion && c.id_imparticion===sec.id_imparticion).map(c=>({ ...c, texto_etiquetado:c.texto }));
    return { sesion:{ ...sec, promedio_general: sec.promedio_general==null?null:Number(sec.promedio_general) }, alumnos: als, preguntas: pregs, comentarios: coms };
  });

  const totalEncuestas = new Set(seccionesOut.flatMap(s=>s.alumnos.map(a=>a.id_participacion))).size;
  let sumaP=0,totalR=0;
  for(const s of seccionesOut) for(const p of s.preguntas){ sumaP += Number(p.promedio)*Number(p.respuestas); totalR += Number(p.respuestas); }
  res.json({ id_profesor:idProfesor, profesor: secciones[0].profesor, secciones: seccionesOut, totalEncuestas, promedioGeneral: totalR>0? +(sumaP/totalR).toFixed(2):null });
}));

try {
  await asegurarAdminSistema();
} catch (e) {
  console.warn('No se pudo preparar el perfil de auditoría:', maskError(e));
}

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`API escuchando en http://localhost:${port} (BD no mostrada)`));
