# Evaluación Docente — Universidad del Norte de Guanajuato

Aplicación Angular + API Node/Express sobre **TiDB Cloud** (compatible con MySQL 8) para
evaluar a los profesores de un grupo. El sistema tiene dos actores:

- **Administrador:** inicia sesión con correo y contraseña. Administra catálogos,
  cuestionarios, sesiones y resultados.
- **Alumno:** anónimo. Entra únicamente con la clave de su grupo mientras la evaluación está
  abierta y no ve resultados.

Los profesores no acceden al sistema. El administrador imprime **un PDF por profesor**.

## Requisitos

- Node.js 20+ y npm.
- Una base de datos TiDB Cloud Starter (MySQL-compatible, TLS obligatorio).

## Configuración

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` como `.env` y completa las credenciales de TiDB:

   ```env
   TIDB_HOST=...
   TIDB_PORT=4000
   TIDB_USER=...
   TIDB_PASSWORD=...
   TIDB_DATABASE=test
   TIDB_SSL=true
   PORT=3000
   CORS_ORIGIN=http://localhost:4200
   ADMIN_EMAIL=admin@local.test
   ADMIN_PASSWORD=admin1234
   ADMIN_NAME=Administrador
   AUTH_TOKEN_SECRET=una-cadena-larga-y-aleatoria
   ```

   El `.env` está ignorado por git. Nunca lo subas al repositorio.

   La API crea o actualiza la cuenta de administrador con `ADMIN_EMAIL` y
   `ADMIN_PASSWORD` **cada vez que inicia**. Cambia esos valores antes de publicar la
   aplicación.

3. Aplica el esquema y los datos iniciales (**solo la primera vez** o si la base está vacía):

   ```bash
   npm run db:tidb:apply -- --env-file ".env"
   ```

   Para revisar el estado de las tablas:

   ```bash
   npm run db:tidb:status -- --env-file ".env"
   ```

   La base vive en TiDB Cloud: **todas las computadoras usan la misma** y no hay que
   volver a aplicar el esquema en cada una.

4. Arranca la API y el frontend juntos:

   ```bash
   npm start
   ```

   Abre `http://localhost:4200` y entra con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Autenticación

- `POST /api/auth/login` valida correo y contraseña contra `admin_perfil`.
- La contraseña se guarda con **scrypt + sal aleatoria**; nunca en texto plano.
- La API emite un token firmado con `AUTH_TOKEN_SECRET` (12 horas de vigencia).
- El front guarda el token en `localStorage` y lo envía como `Authorization: Bearer …`.
- Los endpoints de catálogos, sesiones, cuestionarios y reportes exigen sesión.
- La encuesta del alumno (`/api/rpc/...`) y `/api/cuestionarios/activo` son públicos.
- Tras 10 intentos fallidos desde una misma IP, el login se bloquea 15 minutos.

## Base de datos

El esquema vive en `db/` y está adaptado a TiDB/MySQL 8:

| Archivo | Contenido |
| --- | --- |
| `01_tidb_schema.sql` | Tablas, restricciones, índices y vistas |
| `05_tidb_seed.sql` | Catálogo y cuestionario oficial de 12 preguntas |

La lógica que antes vivía en funciones/triggers/RLS de Postgres ahora está en la API
(`server/src/index.mjs`): autenticación, validación de respuestas, envío atómico, control de
sesiones y reportes.

## Desarrollo

```bash
npm start        # API (3000) + frontend (4200) en un solo comando
npm run start:web  # solo el frontend
npm run server -- --env-file ".env"  # solo la API
npm run build    # compila a dist/
npm run lint     # análisis estático
npm test         # pruebas unitarias (Vitest)
```

`npm start` requiere el archivo `.env` en la raíz. Si falta, el comando lo indica.

## Rutas

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/` | Público | Redirige al panel (o al login si no hay sesión) |
| `/login` | Público | Acceso del administrador |
| `/evaluacion` | Público | Encuesta anónima con clave de grupo |
| `/app/resultados` | Administrador | Reporte por profesor (imprimible) |
| `/app/sesiones` | Administrador | Sesiones, contadores y bitácora |
| `/app/cuestionarios` | Administrador | Cuestionarios versionados y sus preguntas |
| `/app/catalogos` | Administrador | Materias, profesores, grupos e imparticiones |

## Documentación

- `docs/modelo-datos.md`: tablas, endpoints y reglas.
- `docs/contratos/`: contrato de cada módulo con la API.

## Flujo de una evaluación

1. El administrador inicia sesión y registra materias, profesores, grupos e imparticiones.
2. Publica el cuestionario de 12 preguntas.
3. Crea una sesión para el grupo con fecha y hora de inicio y fin.
4. Los alumnos entran a `/evaluacion` con la clave del grupo. Cada dispositivo recibe un
   consecutivo (`GTI171_1`, `GTI171_2`, …) y un token para continuar después.
5. Cada alumno califica de 0 a 10 las 12 preguntas de todos sus profesores y puede dejar un
   comentario por profesor.
6. Al enviar, la API valida todo y registra la encuesta de forma atómica. No se puede
   reenviar desde el mismo dispositivo.
7. El administrador entra a Resultados, elige un profesor y filtra por versión de
   cuestionario si lo necesita, e imprime su PDF.
