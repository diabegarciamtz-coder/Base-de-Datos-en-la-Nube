// Levanta la API y el frontend con un solo comando: npm start
// Requiere un archivo .env en la raíz (se incluye en este repositorio privado).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const envFile = path.join(root, '.env');

if (!fs.existsSync(envFile)) {
  console.error('\n[dev] No existe .env en la raíz del proyecto.');
  console.error('[dev] Copia .env.example como .env y completa las credenciales de TiDB.');
  console.error('[dev] PowerShell: Copy-Item .env.example .env\n');
  process.exit(1);
}

const ngCli = path.join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const hijos = [];
let cerrando = false;

function lanzar(nombre, comando, args, color) {
  const hijo = spawn(comando, args, {
    cwd: root,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  hijos.push(hijo);

  const prefijo = `\x1b[${color}m[${nombre}]\x1b[0m `;
  const escribir = (flujo) => (data) => {
    for (const linea of data.toString().split(/\r?\n/)) {
      if (linea.trim()) flujo.write(prefijo + linea + '\n');
    }
  };
  hijo.stdout.on('data', escribir(process.stdout));
  hijo.stderr.on('data', escribir(process.stderr));

  hijo.on('exit', (codigo) => {
    if (!cerrando && codigo !== 0 && codigo !== null) {
      console.error(`${prefijo}terminó con código ${codigo}. Cerrando todo...`);
      detener();
    }
  });

  return hijo;
}

function detener() {
  if (cerrando) return;
  cerrando = true;
  for (const hijo of hijos) {
    if (hijo.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      hijo.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(0), 300);
}

process.on('SIGINT', detener);
process.on('SIGTERM', detener);

console.log('[dev] Iniciando API (http://localhost:3000) y frontend (http://localhost:4200)...');
console.log('[dev] Abre http://localhost:4200 cuando el frontend termine de compilar.\n');

if (!fs.existsSync(ngCli)) {
  console.error('\n[dev] No se encontró Angular CLI. Ejecuta primero: npm install\n');
  process.exit(1);
}

lanzar('api', process.execPath, ['server/src/index.mjs', '--env-file', '.env'], '36');
lanzar('web', process.execPath, [ngCli, 'serve'], '35');
